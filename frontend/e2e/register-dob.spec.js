import { test, expect } from '@playwright/test';

test.describe('Registration, DOB Picker & Legal Agreement', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/register');
  });

  test('should render role selector with Patient and Caregiver options', async ({ page }) => {
    await expect(page.locator('h2')).toContainText('Create CareSync Account');
    
    const patientTab = page.getByRole('button', { name: 'I am a Patient' });
    const caregiverTab = page.getByRole('button', { name: 'I am a Caregiver' });

    await expect(patientTab).toBeVisible();
    await expect(caregiverTab).toBeVisible();
  });

  test('should show Date of Birth picker for Patient and hide for Caregiver', async ({ page }) => {
    // Default is Patient
    await expect(page.getByText('Date of Birth')).toBeVisible();

    // Switch to Caregiver
    await page.getByRole('button', { name: 'I am a Caregiver' }).click();
    await expect(page.getByText('Date of Birth')).not.toBeVisible();

    // Switch back to Patient
    await page.getByRole('button', { name: 'I am a Patient' }).click();
    await expect(page.getByText('Date of Birth')).toBeVisible();
  });

  test('should display segmented Day, Month, Year dropdowns and format live date as DD/MM/YYYY', async ({ page }) => {
    // Locate the select dropdowns for Day, Month, Year
    const daySelect = page.locator('select').filter({ hasText: 'Day' });
    const monthSelect = page.locator('select').filter({ hasText: 'Month' });
    const yearSelect = page.locator('select').filter({ hasText: 'Year' });

    await expect(daySelect).toBeVisible();
    await expect(monthSelect).toBeVisible();
    await expect(yearSelect).toBeVisible();

    // Select Day = 15, Month = 05 (May), Year = 1995
    await daySelect.selectOption('15');
    await monthSelect.selectOption('05');
    await yearSelect.selectOption('1995');

    // Verify live formatted display in DD/MM/YYYY
    const formattedDateText = page.getByText(/Formatted: 15\/05\/1995 \(DD\/MM\/YYYY\)/);
    await expect(formattedDateText).toBeVisible();
  });

  test('should toggle between Segmented Dropdowns and Native Calendar mode', async ({ page }) => {
    const toggleBtn = page.getByRole('button', { name: /Native Calendar/i });
    await expect(toggleBtn).toBeVisible();

    // Switch to Native Calendar
    await toggleBtn.click();
    const dateInput = page.locator('input[type="date"]');
    await expect(dateInput).toBeVisible();

    // Switch back to Segmented Dropdowns
    const switchBackBtn = page.getByRole('button', { name: /Segmented Dropdowns/i });
    await switchBackBtn.click();
    await expect(page.locator('select').filter({ hasText: 'Day' })).toBeVisible();
  });

  test('should require Terms & Conditions checkbox before creating account', async ({ page }) => {
    const termsCheckbox = page.locator('#terms-checkbox');
    await expect(termsCheckbox).toBeVisible();
    await expect(termsCheckbox).not.toBeChecked();

    // Check links to Terms and Privacy Policy
    const termsLink = page.getByRole('link', { name: 'Terms & Conditions' });
    const privacyLink = page.getByRole('link', { name: 'Privacy Policy' });

    await expect(termsLink).toBeVisible();
    await expect(termsLink).toHaveAttribute('href', '/terms');
    await expect(privacyLink).toBeVisible();
    await expect(privacyLink).toHaveAttribute('href', '/privacy');

    // Fill registration fields but leave checkbox unchecked
    await page.locator('input[placeholder="Jane Doe"]').fill('Playwright Test User');
    await page.locator('input[type="email"]').fill('playwright_test@caresync.com');
    await page.locator('input[type="password"]').fill('ValidPassword123!');

    // Click submit
    await page.getByRole('button', { name: 'Create Account' }).click();

    // Form should not navigate away because checkbox is required
    await expect(page).toHaveURL(/\/register/);
    
    // Checkbox is invalid
    const isRequired = await termsCheckbox.evaluate((el) => el.required);
    expect(isRequired).toBe(true);
  });
});

