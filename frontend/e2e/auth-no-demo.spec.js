import { test, expect } from '@playwright/test';

test.describe('Authentication & Demo Removal Verification', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.waitForLoadState('networkidle');
  });

  test('should render email and password inputs with submit button', async ({ page }) => {
    await expect(page.locator('h2')).toContainText('Sign In to CareSync');
    
    // Email and password inputs
    const emailInput = page.locator('input[type="email"]');
    const passwordInput = page.locator('input[type="password"]');
    const submitBtn = page.getByRole('button', { name: 'Sign In' });

    await expect(emailInput).toBeVisible();
    await expect(passwordInput).toBeVisible();
    await expect(submitBtn).toBeVisible();

    // Verify fields are empty initially (no prefilled demo credentials)
    await expect(emailInput).toHaveValue('');
    await expect(passwordInput).toHaveValue('');
  });

  test('should render Google Sign-In option', async ({ page }) => {
    const googleBtn = page.getByRole('button', { name: /Continue with Google/i });
    await expect(googleBtn).toBeVisible();
  });

  test('VERIFICATION: must NOT contain any demo accounts, prefilled credentials, or demo buttons', async ({ page }) => {
    // Check that common demo buttons or labels are absent
    await expect(page.getByRole('button', { name: /patient demo/i })).not.toBeVisible();
    await expect(page.getByRole('button', { name: /caregiver demo/i })).not.toBeVisible();
    await expect(page.getByRole('button', { name: /try as guest/i })).not.toBeVisible();
    await expect(page.getByText(/demo mode/i)).not.toBeVisible();
    await expect(page.getByText('demo.patient@caresync.com')).not.toBeVisible();
    await expect(page.getByText('demo.caregiver@caresync.com')).not.toBeVisible();

    // Ensure entire login body does not contain the word 'demo'
    const bodyText = await page.locator('body').innerText();
    expect(bodyText.toLowerCase()).not.toContain('patient demo');
    expect(bodyText.toLowerCase()).not.toContain('caregiver demo');
    expect(bodyText.toLowerCase()).not.toContain('try as guest');
  });

  test('should display error message when login fails with invalid credentials', async ({ page }) => {
    const emailInput = page.locator('input[type="email"]');
    const passwordInput = page.locator('input[type="password"]');
    const submitBtn = page.getByRole('button', { name: 'Sign In' });

    await expect(emailInput).toBeVisible();
    await emailInput.fill('nonexistent_user_99@caresync.com');
    await passwordInput.fill('WrongPassword123!');
    await submitBtn.click();

    // Expect error alert banner
    const errorBanner = page.locator('.bg-rose-50');
    await expect(errorBanner).toBeVisible({ timeout: 15000 });
  });

  test('should link to registration page', async ({ page }) => {
    const createAccountLink = page.getByRole('link', { name: 'Create an account' });
    await expect(createAccountLink).toBeVisible();
    await createAccountLink.click();
    await expect(page).toHaveURL(/\/register/);
  });
});

