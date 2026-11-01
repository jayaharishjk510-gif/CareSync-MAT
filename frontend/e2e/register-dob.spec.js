import { test, expect } from '@playwright/test';

test.describe('Registration, Native DOB Picker & Implicit Legal Consent', () => {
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

  test('should use a single native input[type="date"] with validation and live DD/MM/YYYY formatting', async ({ page }) => {
    // Only a single native date input should exist
    const dateInput = page.locator('input[type="date"]');
    await expect(dateInput).toBeVisible();
    await expect(dateInput).toHaveCount(1);

    // Verify native max attribute is set to prevent future dates
    const maxAttr = await dateInput.getAttribute('max');
    expect(maxAttr).toBeTruthy();

    // Verify absence of custom segmented dropdowns
    await expect(page.locator('select')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Segmented Dropdowns/i })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Native Calendar/i })).toHaveCount(0);

    // Fill valid date 1995-05-15
    await dateInput.fill('1995-05-15');

    // Live display formatted as DD/MM/YYYY
    const formattedDisplay = page.getByText(/Formatted: 15\/05\/1995 \(DD\/MM\/YYYY\)/);
    await expect(formattedDisplay).toBeVisible();
  });

  test('should replace terms checkbox with implicit consent notice below Sign Up button', async ({ page }) => {
    // Strict verification: checkbox for terms must NOT exist in the DOM
    await expect(page.locator('#terms-checkbox')).toHaveCount(0);
    await expect(page.locator('input[type="checkbox"]')).toHaveCount(0);

    // Verify Sign Up button is visible
    const signUpBtn = page.getByRole('button', { name: 'Sign Up', exact: true });
    await expect(signUpBtn).toBeVisible();

    // Verify implicit consent notice text
    const notice = page.getByText(/By clicking Sign Up, you agree to our/i);
    await expect(notice).toBeVisible();

    // Check links within implicit consent notice
    const termsLink = page.getByRole('link', { name: 'Terms and Conditions' });
    const privacyLink = page.getByRole('link', { name: 'Privacy Policy' });

    await expect(termsLink).toBeVisible();
    await expect(termsLink).toHaveAttribute('href', '/terms');
    await expect(privacyLink).toBeVisible();
    await expect(privacyLink).toHaveAttribute('href', '/privacy');
  });
});
