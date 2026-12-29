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
const ADMIN_EMAIL = `audit-ui-admin-${TS}@example.com`;
const PASSWORD = 'AuditPassword123!';

let adminUserId = '';

test.describe.serial('Phase 3 UI/UX & Accessibility Verification', () => {
  test.beforeAll(async () => {
    const res = await fetch(`${BACKEND_URL}/api/auth/sign-up/email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: ADMIN_URL },
      body: JSON.stringify({ name: 'Audit UI Admin', email: ADMIN_EMAIL, password: PASSWORD }),
    });
    if (!res.ok) throw new Error(`Admin signup failed: ${res.status} ${await res.text()}`);
    const data = await res.json();
    adminUserId = data.user.id;

    const db = new Client({ connectionString: process.env.DATABASE_URL });
    await db.connect();
    try {
      await db.query('UPDATE "user" SET "emailVerified" = true, role = \'admin\' WHERE id = $1', [adminUserId]);
    } finally {
      await db.end();
    }
  });

  test.afterAll(async () => {
    if (!adminUserId) return;
    const db = new Client({ connectionString: process.env.DATABASE_URL });
    await db.connect();
    try {
      await db.query('DELETE FROM "session" WHERE "userId" = $1', [adminUserId]);
      await db.query('DELETE FROM "account" WHERE "userId" = $1', [adminUserId]);
      await db.query('DELETE FROM "user" WHERE id = $1', [adminUserId]);
    } finally {
      await db.end();
    }
  });

  test('Consumer skip link, single <main> landmark, and /shop-kits clear search', async ({ page }) => {
    for (const route of ['/', '/shop-kits', '/accessibility', '/faqs', '/how-it-works']) {
      await page.goto(route, { waitUntil: 'domcontentloaded' });
      const mainCount = await page.locator('main').count();
      expect(mainCount, `Single <main> on ${route}`).toBeLessThanOrEqual(1);
    }

    await page.goto('/shop-kits', { waitUntil: 'networkidle' });
    // Skip link appears on Tab
    await page.keyboard.press('Tab');
    await expect(page.locator('.cb-skip-link')).toBeFocused();

    // Search + Clear search button
    const searchInput = page.getByLabel('Search holidays');
    await searchInput.fill('Christmas');
    await expect(page.locator('.cb-holiday-card')).toHaveCount(1);
    const clearBtn = page.getByRole('button', { name: 'Clear search' });
    await expect(clearBtn).toBeVisible();
    await clearBtn.click();
    await expect(searchInput).toHaveValue('');
    expect(page.url()).not.toContain('search=');
  });

  test('Consumer mobile nav drawer traps focus and restores focus on Escape', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/', { waitUntil: 'networkidle' });

    const menuBtn = page.locator('.cb-hamburger');
    await expect(menuBtn).toBeVisible();
    await expect(menuBtn).toHaveAttribute('aria-expanded', 'false');

    await menuBtn.click();
    await expect(menuBtn).toHaveAttribute('aria-expanded', 'true');
    const drawer = page.locator('#cb-mobile-drawer[role="dialog"][aria-modal="true"]');
    await expect(drawer).toBeVisible();

    // Tab several times and ensure focus stays inside drawer
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press('Tab');
      const insideDrawer = await page.evaluate(() => {
        const d = document.getElementById('cb-mobile-drawer');
        return !!d && d.contains(document.activeElement);
      });
      expect(insideDrawer).toBeTruthy();
    }

    // Escape closes drawer and returns focus to .cb-hamburger
    await page.keyboard.press('Escape');
    await expect(drawer).not.toBeVisible();
    await expect(menuBtn).toBeFocused();
  });

  test('Admin mobile drawer, quick-jumper, dashboard honesty, and explicit sign-out', async ({ page }) => {
    test.setTimeout(60000);
    await page.goto(`${ADMIN_URL}/signin`, { waitUntil: 'networkidle' });
    await page.locator('input[type="email"]').fill(ADMIN_EMAIL);
    await page.locator('input[type="password"]').fill(PASSWORD);
    await page.locator('button[type="submit"]').click();
    await page.waitForURL((url) => url.origin === ADMIN_URL && !url.pathname.includes('/signin'), { timeout: 15000 });

    // Dashboard honesty: no dead range buttons or hardcoded forecast text
    await expect(page.locator('body')).not.toContainText('480 reserved');
    await expect(page.locator('button:has-text("7 days")')).toHaveCount(0);

    // Topbar quick-jumper navigates to Orders
    const jumper = page.getByLabel('Jump to admin section');
    await jumper.fill('Orders');
    await jumper.press('Enter');
    await page.waitForURL(/\/orders/, { timeout: 10000 });

    // Tablet/Mobile viewport drawer & no horizontal overflow
    await page.setViewportSize({ width: 768, height: 1024 });
    const mobBtn = page.locator('.mob-menu-btn');
    await expect(mobBtn).toBeVisible();
    await mobBtn.click();
    const adminDrawer = page.locator('.sb-mobile-overlay[role="dialog"][aria-modal="true"]');
    await expect(adminDrawer).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(adminDrawer).not.toBeVisible();

    const overflowX = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflowX).toBe(false);

    // Clicking .sb-user name does NOT sign out; clicking explicit .sb-signout-btn DOES sign out
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.locator('.sb-user .nm').click();
    await page.waitForTimeout(300);
    expect(page.url()).not.toContain('/signin');

    await page.locator('.sb-signout-btn').click();
    await page.waitForURL(/\/signin/, { timeout: 10000 });
    expect(page.url()).toContain('/signin');
  });
});
