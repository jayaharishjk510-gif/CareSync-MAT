import { test, expect } from '@playwright/test';

test.describe('Root Navigation & Direct Auth Gate (Landing Page Removed)', () => {
  test('should open app directly on Login screen when not authenticated', async ({ page }) => {
    await page.goto('/');

    // Directly redirects to /login
    await expect(page).toHaveURL(/\/login/);
    await expect(page.locator('h2')).toContainText('Sign In to CareSync');

    // Consistent brand logo should be present
    const brandLogo = page.locator('img[alt="CareSync"]');
    await expect(brandLogo).toBeVisible();

    // Verify absence of old landing page hero and footer
    await expect(page.locator('h1:has-text("Never Miss a Dose")')).toHaveCount(0);
    await expect(page.getByText('CareSync Health Organization Tool')).toHaveCount(0);
  });

  test('should navigate between Login and Register screens directly', async ({ page }) => {
    await page.goto('/login');

    const registerLink = page.getByRole('link', { name: /Create an account/i });
    await expect(registerLink).toBeVisible();
    await registerLink.click();

    await expect(page).toHaveURL(/\/register/);
    await expect(page.locator('h2')).toContainText('Create CareSync Account');

    const signInLink = page.getByRole('link', { name: /Sign in/i });
    await expect(signInLink).toBeVisible();
    await signInLink.click();

    await expect(page).toHaveURL(/\/login/);
  });
});
