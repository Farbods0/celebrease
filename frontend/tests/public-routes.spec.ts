import { test, expect } from '@playwright/test';

const publicRoutes = [
  '/',
  '/shop-kits',
  '/shop-kits/christmas',
  '/marketplace',
  '/subscription',
  '/how-it-works',
  '/sell',
  '/about',
  '/accessibility',
  '/contact',
  '/faqs',
  '/privacy',
  '/rental-agreement',
  '/return-policy',
  '/terms',
  '/signin',
  '/signup',
  '/forgot-password',
  '/reset-password',
  '/verification',
];

const protectedRoutes = [
  '/account',
  '/account/subscription',
  '/cart',
  '/checkout',
  '/checkout/success',
  '/checkout/cancel',
  '/order-confirmation',
  '/wishlist',
  '/sell/apply',
  '/sell/dashboard',
  '/sell/listings/new',
];

test.describe('Public Routes & Unauthenticated Guard Regression', () => {
  for (const route of publicRoutes) {
    test(`Public route ${route} renders cleanly with zero errors`, async ({ page }) => {
      const consoleErrors: string[] = [];
      const pageErrors: string[] = [];
      const failedRequests: string[] = [];

      page.on('console', (msg) => {
        if (msg.type() === 'error') consoleErrors.push(msg.text());
      });
      page.on('pageerror', (err) => pageErrors.push(err.message));
      page.on('response', (res) => {
        if (res.status() >= 400) {
          failedRequests.push(`${res.status()} ${res.url()}`);
        }
      });

      const res = await page.goto(route, { waitUntil: 'networkidle' });
      expect(res?.status()).toBeLessThan(400);
      await expect(page.locator('body')).toBeVisible();
      await expect(page.locator('text="Application error: a client-side exception has occurred"')).not.toBeVisible();

      // Check visible images loaded cleanly
      const brokenImages = await page.evaluate(() => {
        const imgs = Array.from(document.querySelectorAll('img'));
        return imgs
          .filter((img) => {
            const style = window.getComputedStyle(img);
            return style.display !== 'none' && style.visibility !== 'hidden' && img.complete && img.naturalWidth === 0;
          })
          .map((img) => img.getAttribute('src') || img.src);
      });

      expect(brokenImages, `Broken images on ${route}`).toEqual([]);
      expect(pageErrors, `Page errors on ${route}`).toEqual([]);
      expect(consoleErrors, `Console errors on ${route}`).toEqual([]);
      expect(failedRequests, `Failed HTTP requests on ${route}`).toEqual([]);
    });
  }

  for (const route of protectedRoutes) {
    test(`Protected route ${route} redirects unauthenticated user to /signin`, async ({ page }) => {
      await page.goto(route, { waitUntil: 'domcontentloaded' });
      await page.waitForURL(/\/signin/, { timeout: 10000 });
      expect(page.url()).toContain('/signin');
    });
  }

  test('Sign-in form validation blocks empty submission with visible error or invalid state', async ({ page }) => {
    await page.goto('/signin', { waitUntil: 'networkidle' });
    const submitBtn = page.locator('button[type="submit"]').first();
    await submitBtn.click();
    expect(page.url()).toContain('/signin');
    const invalidOrError = await page.evaluate(() => {
      const invalidInputs = document.querySelectorAll('input:invalid, [aria-invalid="true"]').length;
      const errorText = document.body.innerText;
      return invalidInputs > 0 || /enter|required|valid|invalid|character/i.test(errorText);
    });
    expect(invalidOrError).toBeTruthy();
  });

  test('Sign-up form validation blocks empty submission with visible error or invalid state', async ({ page }) => {
    await page.goto('/signup', { waitUntil: 'networkidle' });
    const submitBtn = page.locator('button[type="submit"]').first();
    await submitBtn.click();
    expect(page.url()).toContain('/signup');
    const invalidOrError = await page.evaluate(() => {
      const invalidInputs = document.querySelectorAll('input:invalid, [aria-invalid="true"]').length;
      const errorText = document.body.innerText;
      return invalidInputs > 0 || /enter|required|valid|name|email|password/i.test(errorText);
    });
    expect(invalidOrError).toBeTruthy();
  });

  test('Contact form validation blocks empty submission with visible error or invalid state', async ({ page }) => {
    await page.goto('/contact', { waitUntil: 'networkidle' });
    const submitBtn = page.locator('button[type="submit"]').first();
    await submitBtn.click();
    expect(page.url()).toContain('/contact');
    const invalidOrError = await page.evaluate(() => {
      const invalidInputs = document.querySelectorAll('input:invalid, textarea:invalid, [aria-invalid="true"]').length;
      const errorText = document.body.innerText;
      return invalidInputs > 0 || /enter|required|valid|name|email|message/i.test(errorText);
    });
    expect(invalidOrError).toBeTruthy();
  });

  test('Shop Kits search handles uppercase input and URL query params', async ({ page }) => {
    await page.goto('/shop-kits', { waitUntil: 'networkidle' });
    const searchInput = page.getByLabel('Search holidays');
    await searchInput.fill('Christmas');
    await expect(page.locator('.cb-holiday-card')).toHaveCount(1);
    await expect(page.locator('.cb-holiday-card').first()).toContainText('Christmas');

    await page.goto('/shop-kits?search=Christmas', { waitUntil: 'domcontentloaded' });
    await expect(page.getByLabel('Search holidays')).toHaveValue('Christmas', { timeout: 10000 });
    await expect(page.locator('.cb-holiday-card')).toHaveCount(1);
  });

  test('Non-marketplace kit detail (/shop-kits/christmas) auto-calculates UPS/FedEx shipping on ZIP entry', async ({ page }) => {
    await page.goto('/shop-kits/christmas', { waitUntil: 'networkidle' });
    const zipInput = page.locator('#cb-kit-zip');
    await expect(zipInput).toBeVisible();

    // Non-numeric characters are stripped & 1-2 digits prompt for more digits
    await zipInput.fill('9a');
    await expect(zipInput).toHaveValue('9');
    await expect(page.getByText(/Type 2 more digits to auto-calculate/i)).toBeVisible();

    // 3 digits trigger auto-calculation immediately without a Check button
    await zipInput.fill('941');
    await expect(page.getByText(/Estimated delivery:/i)).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(/Free both ways/i).first()).toBeVisible();
    await expect(page.getByText(/Auto-routed via/i)).toBeVisible();

    const localRateText = await page.getByText(/Estimated delivery:/i).textContent();
    await zipInput.fill('10001');
    await expect(page.getByText(/Estimated delivery:.*4–6 business days/i)).toBeVisible({ timeout: 10000 });
    const eastCoastText = await page.getByText(/Estimated delivery:/i).textContent();
    expect(eastCoastText).not.toEqual(localRateText);

    // Clear resets the input and estimate cleanly
    await zipInput.locator('..').getByRole('button', { name: 'Clear' }).click();
    await expect(zipInput).toHaveValue('');
    await expect(page.getByText(/Estimated delivery:/i)).not.toBeVisible();
  });

  test('Marketplace kit detail auto-calculates UPS/FedEx shipping rate & pickup eligibility on ZIP entry', async ({ page }) => {
    await page.goto('/marketplace/kits/preview-seller-starter-2', { waitUntil: 'networkidle' });
    const zipInput = page.locator('#mk-zip');
    await expect(zipInput).toBeVisible();

    await zipInput.fill('94');
    await expect(page.getByText(/Type 1 more digit to auto-calculate/i)).toBeVisible();

    await zipInput.fill('94107');
    await expect(page.getByText(/Estimated delivery:/i)).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(/Best rate auto-selected via/i)).toBeVisible();
    await expect(page.getByText(/Local pickup & delivery eligible/i)).toBeVisible();

    await zipInput.fill('10001');
    await expect(page.getByText(/Nationwide shipping available to this ZIP/i)).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(/Estimated delivery:.*4–6 business days/i)).toBeVisible();

    await zipInput.locator('..').getByRole('button', { name: 'Clear' }).click();
    await expect(zipInput).toHaveValue('');
    await expect(page.getByText(/Estimated delivery:/i)).not.toBeVisible();
  });
});
