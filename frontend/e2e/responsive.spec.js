import { test, expect } from '@playwright/test';

test.describe('Mobile & Desktop Viewport Responsiveness', () => {
  const pagesToTest = ['/', '/login', '/register', '/terms', '/privacy', '/data-deletion'];

  for (const path of pagesToTest) {
    test(`should render ${path} cleanly without horizontal overflow`, async ({ page }) => {
      await page.goto(path);
      
      // Wait for content to stabilize
      await page.waitForLoadState('domcontentloaded');

      // Check document dimensions: document scrollWidth should not exceed window innerWidth
      const hasOverflow = await page.evaluate(() => {
        const docWidth = document.documentElement.scrollWidth;
        const viewportWidth = window.innerWidth;
        // Allow at most 1px rounding tolerance
        return docWidth > viewportWidth + 1;
      });

      expect(hasOverflow).toBe(false);
    });
  }

  test('should display readable buttons and inputs on small mobile screens (360px)', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await page.goto('/login');

    const emailInput = page.locator('input[type="email"]');
    const submitBtn = page.getByRole('button', { name: 'Sign In' });

    await expect(emailInput).toBeVisible();
    await expect(submitBtn).toBeVisible();

    const btnBox = await submitBtn.boundingBox();
    expect(btnBox).not.toBeNull();
    // Verify touch target is at least 40px tall for mobile accessibility
    expect(btnBox.height).toBeGreaterThanOrEqual(40);
  });
});

