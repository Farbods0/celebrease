import { test, expect } from '@playwright/test';
import { createRequire } from 'module';
import path from 'path';

const require = createRequire(path.resolve(process.cwd(), '../package.json'));
const dotenv = require('dotenv');
const { Client } = require('pg');

dotenv.config({ path: path.resolve(process.cwd(), '../.env') });

const BACKEND_URL = process.env.NEXT_PUBLIC_APP_SERVER || 'http://localhost:5000';
const ADMIN_URL = 'http://localhost:4003';
const TS = Date.now();
const CONSUMER_EMAIL = `audit-consumer-${TS}@example.com`;
const SELLER_EMAIL = `audit-seller-${TS}@example.com`;
const PASSWORD = 'AuditPassword123!';

let consumerId = '';
let sellerUserId = '';
let sellerId = '';

async function getDb() {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  return client;
}

test.describe.serial('Consumer, Seller & RBAC E2E Regression', () => {
  test.beforeAll(async () => {
    // 1. Create consumer via BetterAuth sign-up
    const cRes = await fetch(`${BACKEND_URL}/api/auth/sign-up/email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:4000' },
      body: JSON.stringify({ name: 'Audit Consumer', email: CONSUMER_EMAIL, password: PASSWORD }),
    });
    if (!cRes.ok) throw new Error(`Consumer signup failed: ${cRes.status} ${await cRes.text()}`);
    const cData = await cRes.json();
    consumerId = cData.user.id;

    // 2. Create seller user via BetterAuth sign-up
    const sRes = await fetch(`${BACKEND_URL}/api/auth/sign-up/email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:4000' },
      body: JSON.stringify({ name: 'Audit Seller', email: SELLER_EMAIL, password: PASSWORD }),
    });
    if (!sRes.ok) throw new Error(`Seller signup failed: ${sRes.status} ${await sRes.text()}`);
    const sData = await sRes.json();
    sellerUserId = sData.user.id;

    // 3. Verify emails & create an APPROVED Seller profile in DB
    const db = await getDb();
    try {
      await db.query('UPDATE "user" SET "emailVerified" = true WHERE id = ANY($1)', [[consumerId, sellerUserId]]);
      const slug = `audit-seller-${TS}`;
      const ins = await db.query(
        `INSERT INTO "seller" (id, "userId", type, "displayName", slug, bio, phone, "postalCode", city, state, status, "createdAt", "updatedAt")
         VALUES (gen_random_uuid()::text, $1, 'INDIVIDUAL', $2, $3, $4, $5, $6, $7, $8, 'APPROVED', NOW(), NOW())
         RETURNING id`,
        [sellerUserId, 'Audit Seller Shop', slug, 'E2E Audit Seller', '5550100000', '90210', 'Beverly Hills', 'CA']
      );
      sellerId = ins.rows[0].id;
    } finally {
      await db.end();
    }
  });

  test.afterAll(async () => {
    const db = await getDb();
    try {
      if (sellerId) {
        await db.query('DELETE FROM "kit" WHERE "sellerId" = $1', [sellerId]);
        await db.query('DELETE FROM "seller" WHERE id = $1', [sellerId]);
      }
      const ids = [consumerId, sellerUserId].filter(Boolean);
      if (ids.length) {
        await db.query('DELETE FROM "cart_item" WHERE "cartId" IN (SELECT id FROM "cart" WHERE "userId" = ANY($1))', [ids]);
        await db.query('DELETE FROM "cart_addon" WHERE "cartId" IN (SELECT id FROM "cart" WHERE "userId" = ANY($1))', [ids]);
        await db.query('DELETE FROM "cart" WHERE "userId" = ANY($1)', [ids]);
        await db.query('DELETE FROM "holiday_love" WHERE "userId" = ANY($1)', [ids]);
        await db.query('DELETE FROM "address" WHERE "userId" = ANY($1)', [ids]);
        await db.query('DELETE FROM "session" WHERE "userId" = ANY($1)', [ids]);
        await db.query('DELETE FROM "account" WHERE "userId" = ANY($1)', [ids]);
        await db.query('DELETE FROM "user" WHERE id = ANY($1)', [ids]);
      }
    } finally {
      await db.end();
    }
  });

  test('Consumer sign-in, protected navigation, reload persistence, and RBAC isolation', async ({ page }) => {
    test.setTimeout(60000);
    const pageErrors: string[] = [];
    page.on('pageerror', (e) => pageErrors.push(e.message));

    await page.goto('/signin', { waitUntil: 'networkidle' });
    await page.locator('input[type="email"]').fill(CONSUMER_EMAIL);
    await page.locator('input[type="password"]').fill(PASSWORD);
    await page.locator('button[type="submit"]').click();
    await page.waitForURL((url) => !url.pathname.includes('/signin'), { timeout: 15000 });

    // Navigate to /account and verify persistence across reload
    await page.goto('/account', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('body')).toContainText('Audit Consumer', { timeout: 15000 });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('body')).toContainText('Audit Consumer', { timeout: 15000 });

    // Navigate to /wishlist, /cart, /account/subscription, /sell/apply, /checkout/cancel, /order-confirmation
    for (const p of ['/wishlist', '/cart', '/account/subscription', '/sell/apply', '/checkout/cancel', '/order-confirmation']) {
      const res = await page.goto(p, { waitUntil: 'domcontentloaded' });
      expect(res?.status()).toBeLessThan(400);
      await expect(page.locator('body')).toBeVisible();
      await expect(page.locator('text="Application error: a client-side exception has occurred"')).not.toBeVisible();
    }

    // Interactive Workflow: Shop Kit Detail tier selection & AddOn Quick View modal
    await page.goto('/shop-kits/christmas', { waitUntil: 'networkidle' });
    await expect(page.locator('h1').first()).toBeVisible();
    const quickViewBtn = page.locator('button:has-text("Quick View"), [aria-label*="Quick View" i]').first();
    if (await quickViewBtn.isVisible().catch(() => false)) {
      await quickViewBtn.click();
      await expect(page.getByRole('dialog')).toBeVisible({ timeout: 5000 });
      await page.keyboard.press('Escape');
    }

    // RBAC: Consumer must receive 403 on Admin endpoints and non-200/null on Seller endpoints
    const rbacChecks = await page.evaluate(async () => {
      const adminEndpoints = [
        '/api/v1/user',
        '/api/v1/order/admin',
        '/api/v1/admin/marketplace/sellers',
      ];
      const statuses: Record<string, number> = {};
      for (const ep of adminEndpoints) {
        const r = await fetch(ep, { credentials: 'include' });
        statuses[ep] = r.status;
      }
      const sellerKits = await fetch('/api/v1/seller/kits', { credentials: 'include' });
      statuses['/api/v1/seller/kits'] = sellerKits.status;
      return statuses;
    });
    expect(rbacChecks['/api/v1/user']).toBe(403);
    expect(rbacChecks['/api/v1/order/admin']).toBe(403);
    expect(rbacChecks['/api/v1/admin/marketplace/sellers']).toBe(403);
    expect([403, 404]).toContain(rbacChecks['/api/v1/seller/kits']);

    // RBAC: Consumer cannot access Admin Portal and is redirected back to /signin
    await page.goto(`${ADMIN_URL}/signin`, { waitUntil: 'networkidle' });
    await page.locator('input[type="email"]').fill(CONSUMER_EMAIL);
    await page.locator('input[type="password"]').fill(PASSWORD);
    await page.locator('button[type="submit"]').click();
    await expect(page.locator('body')).toContainText(/Only admins can access/i, { timeout: 10000 });
    await page.goto(`${ADMIN_URL}/`, { waitUntil: 'domcontentloaded' });
    await page.waitForURL(/\/signin/, { timeout: 10000 });
    expect(page.url()).toContain('/signin');

    expect(pageErrors).toEqual([]);
  });

  test('Seller authentication, dashboard/gate, seller APIs, and RBAC isolation', async ({ page }) => {
    test.setTimeout(60000);
    const pageErrors: string[] = [];
    page.on('pageerror', (e) => pageErrors.push(e.message));

    await page.goto('/signin', { waitUntil: 'networkidle' });
    await page.locator('input[type="email"]').fill(SELLER_EMAIL);
    await page.locator('input[type="password"]').fill(PASSWORD);
    await page.locator('button[type="submit"]').click();
    await page.waitForURL((url) => !url.pathname.includes('/signin'), { timeout: 15000 });

    // Visit Seller Dashboard (renders either Seller Dashboard or MarketplaceGate depending on config)
    const dashRes = await page.goto('/sell/dashboard', { waitUntil: 'domcontentloaded' });
    expect(dashRes?.status()).toBeLessThan(400);
    await expect(page.locator('body')).toContainText(/Audit Seller Shop|Local Marketplace Launching Soon/, { timeout: 15000 });

    // Visit /sell/listings/new
    const newRes = await page.goto('/sell/listings/new', { waitUntil: 'domcontentloaded' });
    expect(newRes?.status()).toBeLessThan(400);
    await expect(page.locator('text="Application error: a client-side exception has occurred"')).not.toBeVisible();

    // Verify Seller APIs work for authenticated seller & Admin APIs return 403
    const sellerChecks = await page.evaluate(async () => {
      const me = await fetch('/api/v1/seller/me', { credentials: 'include' });
      const meBody = await me.json();
      const kits = await fetch('/api/v1/seller/kits', { credentials: 'include' });
      const orders = await fetch('/api/v1/seller/orders', { credentials: 'include' });
      const payouts = await fetch('/api/v1/seller/payouts', { credentials: 'include' });
      const admin = await fetch('/api/v1/admin/marketplace/sellers', { credentials: 'include' });
      return {
        meStatus: me.status,
        displayName: meBody?.displayName,
        kitsStatus: kits.status,
        ordersStatus: orders.status,
        payoutsStatus: payouts.status,
        adminStatus: admin.status,
      };
    });

    expect(sellerChecks.meStatus).toBe(200);
    expect(sellerChecks.displayName).toBe('Audit Seller Shop');
    expect(sellerChecks.kitsStatus).toBe(200);
    expect(sellerChecks.ordersStatus).toBe(200);
    expect(sellerChecks.payoutsStatus).toBe(200);
    expect(sellerChecks.adminStatus).toBe(403);

    expect(pageErrors).toEqual([]);
  });
});
