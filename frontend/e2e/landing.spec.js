import { test, expect } from '@playwright/test';

test.describe('Landing Page & Navigation', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('should display brand logo, navigation and hero content', async ({ page }) => {
    // Brand header
    await expect(page.locator('header')).toContainText('CareSync');
    
    // Hero title & gradient text
    const heroHeading = page.locator('h1');
    await expect(heroHeading).toBeVisible();
    await expect(heroHeading).toContainText('Never Miss a Dose');
    await expect(heroHeading).toContainText('Keep Family Connected');

    // Value proposition cards
    await expect(page.getByText('Smart Medication Schedules')).toBeVisible();
    await expect(page.getByText('Family Caregiver Alerts')).toBeVisible();
    await expect(page.getByText('Adherence & Stock Tracking')).toBeVisible();

    // Disclaimer footer
    await expect(page.locator('footer')).toContainText('CareSync Health Organization Tool');
  });

  test('should navigate to login page via Sign In link', async ({ page }) => {
    const signInLink = page.getByRole('link', { name: 'Sign In', exact: true });
    await expect(signInLink).toBeVisible();
    await signInLink.click();
    await expect(page).toHaveURL(/\/login/);
    await expect(page.locator('h2')).toContainText('Sign In to CareSync');
  });

  test('should navigate to registration page via Get Started button', async ({ page }) => {
    const getStartedLink = page.getByRole('link', { name: 'Get Started' });
    await expect(getStartedLink).toBeVisible();
    await getStartedLink.click();
    await expect(page).toHaveURL(/\/register/);
    await expect(page.locator('h2')).toContainText('Create CareSync Account');
  });

  test('should navigate to registration page via Start Free Today CTA', async ({ page }) => {
    const ctaLink = page.getByRole('link', { name: 'Start Free Today' });
    await expect(ctaLink).toBeVisible();
    await ctaLink.click();
    await expect(page).toHaveURL(/\/register/);
  });
});

