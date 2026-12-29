import { test, expect } from '@playwright/test';
import { createRequire } from 'module';
import path from 'path';

const require = createRequire(path.resolve(process.cwd(), '../package.json'));
const dotenv = require('dotenv');
const { Client } = require('pg');

dotenv.config({ path: path.resolve(process.cwd(), '../.env') });

const BACKEND_URL = process.env.NEXT_PUBLIC_APP_SERVER || 'http://localhost:5000';
const ADMIN_URL = 'http://localhost:4003';
const CONSUMER_URL = 'http://localhost:4000';
const TS = Date.now();
const ADMIN_EMAIL = `audit-admin-${TS}@example.com`;
const PASSWORD = 'AuditPassword123!';

let adminUserId = '';

async function getDb() {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  return client;
}

const adminRoutes = [
  '/',
  '/holidays',
  '/kits',
  '/inventory',
  '/addons',
  '/orders',
  '/returns',
  '/plans',
  '/subscriptions',
  '/customers',
  '/users',
  '/reviews',
  '/settings',
  '/marketplace/listings',
  '/marketplace/sellers',
  '/marketplace/payouts',
  '/marketplace/settings',
];

test.describe.serial('Admin Portal E2E & RBAC Regression', () => {
  test.beforeAll(async () => {
    const res = await fetch(`${BACKEND_URL}/api/auth/sign-up/email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: ADMIN_URL },
      body: JSON.stringify({ name: 'Audit Admin', email: ADMIN_EMAIL, password: PASSWORD }),
    });
    if (!res.ok) throw new Error(`Admin signup failed: ${res.status} ${await res.text()}`);
    const data = await res.json();
    adminUserId = data.user.id;

    const db = await getDb();
    try {
      await db.query('UPDATE "user" SET "emailVerified" = true, role = \'admin\' WHERE id = $1', [adminUserId]);
    } finally {
      await db.end();
    }
  });

  test.afterAll(async () => {
    if (!adminUserId) return;
    const db = await getDb();
    try {
      await db.query('DELETE FROM "session" WHERE "userId" = $1', [adminUserId]);
      await db.query('DELETE FROM "account" WHERE "userId" = $1', [adminUserId]);
      await db.query('DELETE FROM "user" WHERE id = $1', [adminUserId]);
    } finally {
      await db.end();
    }
  });

  test('Unauthenticated admin root redirects to /signin', async ({ page }) => {
    await page.goto(`${ADMIN_URL}/`, { waitUntil: 'domcontentloaded' });
    await page.waitForURL(/\/signin/, { timeout: 10000 });
    expect(page.url()).toContain('/signin');
  });

  test('Admin sign-in and all 17 admin routes render cleanly with zero errors', async ({ page }) => {
    test.setTimeout(90000);
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    const failedRequests: string[] = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('response', (res) => {
      if (res.status() >= 400 && !res.url().includes('/api/auth/get-session')) {
        failedRequests.push(`${res.status()} ${res.url()}`);
      }
    });

    await page.goto(`${ADMIN_URL}/signin`, { waitUntil: 'networkidle' });
    await page.locator('input[type="email"]').fill(ADMIN_EMAIL);
    await page.locator('input[type="password"]').fill(PASSWORD);
    await page.locator('button[type="submit"]').click();
    await page.waitForURL((url) => url.origin === ADMIN_URL && !url.pathname.includes('/signin'), { timeout: 15000 });

    for (const route of adminRoutes) {
      await page.goto(`${ADMIN_URL}${route}`, { waitUntil: 'networkidle' });
      expect(page.url()).not.toContain('/signin');
      await expect(page.locator('body')).toBeVisible();
      await expect(page.locator('text="Something went wrong"')).not.toBeVisible();
    }

    expect(pageErrors, 'Admin pageErrors').toEqual([]);
    expect(consoleErrors, 'Admin consoleErrors').toEqual([]);
    expect(failedRequests, 'Admin failedRequests').toEqual([]);

    // RBAC: Admin cannot access consumer /account on frontend
    await page.goto(`${CONSUMER_URL}/signin`, { waitUntil: 'networkidle' });
    await page.locator('input[type="email"]').fill(ADMIN_EMAIL);
    await page.locator('input[type="password"]').fill(PASSWORD);
    await page.locator('button[type="submit"]').click();
    await page.waitForTimeout(1000);
    await page.goto(`${CONSUMER_URL}/account`, { waitUntil: 'domcontentloaded' });
    await page.waitForURL(/\/signin/, { timeout: 10000 });
    expect(page.url()).toContain('/signin');
  });
});
