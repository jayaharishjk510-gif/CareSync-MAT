import { test, expect } from '@playwright/test';

test.describe('Protected Routes & Navigation Guard', () => {
  const protectedRoutes = [
    '/dashboard',
    '/caregiver-dashboard',
    '/caregivers',
    '/linked-accounts',
    '/today',
    '/history',
    '/stock',
    '/profile',
  ];

  for (const route of protectedRoutes) {
    test(`should redirect unauthenticated user from ${route} to /login`, async ({ page }) => {
      await page.goto(route);
      await expect(page).toHaveURL(/\/login/);
      await expect(page.locator('h2')).toContainText('Sign In to CareSync');
    });
  }
});

