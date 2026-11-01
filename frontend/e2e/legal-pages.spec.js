import { test, expect } from '@playwright/test';

test.describe('Legal Pages — Terms, Privacy Policy & Data Deletion', () => {
  test('should render Terms & Conditions page with TODO placeholders', async ({ page }) => {
    await page.goto('/terms');
    
    // Header check
    await expect(page.locator('h1')).toContainText('Terms & Conditions');
    await expect(page.getByText('Last Updated')).toBeVisible();

    // Verify key sections are present with TODO placeholders
    await expect(page.getByText(/\[TODO: Legal Review/i).first()).toBeVisible();
    await expect(page.getByText(/Medical Disclaimer/i)).toBeVisible();
    await expect(page.getByText(/Data Collected & Account Registration/i)).toBeVisible();
    await expect(page.getByText(/Caregiver Authorization & QR Linking/i)).toBeVisible();

    // Back button
    const backBtn = page.locator('a[aria-label="Go Back"]');
    await expect(backBtn).toBeVisible();
  });

  test('should render Privacy Policy page with data sovereignty sections', async ({ page }) => {
    await page.goto('/privacy');
    await page.waitForLoadState('networkidle');
    
    // Header check
    await expect(page.locator('h1')).toContainText('Privacy Policy');
    await expect(page.getByText('Last Updated')).toBeVisible();

    // Key sections
    await expect(page.getByRole('heading', { name: /Data We Collect/i })).toBeVisible();
    await expect(page.getByRole('heading', { name: /How We Use Your Data/i })).toBeVisible();
    await expect(page.getByRole('heading', { name: /Data Retention Period/i })).toBeVisible();
    await expect(page.getByRole('heading', { name: /Your Privacy Rights/i })).toBeVisible();

    // Verify TODO placeholders exist for legal text drop-in
    await expect(page.getByText(/\[TODO: Legal Review/i).first()).toBeVisible();
  });

  test('should render Data Deletion Request page and enforce acknowledgment validation', async ({ page }) => {
    await page.goto('/data-deletion');
    
    // Header check
    await expect(page.locator('h1')).toContainText('Request Data Deletion');
    await expect(page.getByText(/Right to Erasure/i)).toBeVisible();
    await expect(page.getByText(/Permanent Deletion Notice/i)).toBeVisible();

    const emailInput = page.locator('input[type="email"]');
    const reasonSelect = page.locator('select');
    const ackCheckbox = page.locator('input[type="checkbox"]');
    const submitBtn = page.getByRole('button', { name: /Submit Deletion Request/i });

    await expect(emailInput).toBeVisible();
    await expect(reasonSelect).toBeVisible();
    await expect(ackCheckbox).toBeVisible();
    await expect(submitBtn).toBeVisible();

    // Fill email but do not check acknowledgment
    await emailInput.fill('user_to_delete@example.com');
    await submitBtn.click();

    // Expect inline error for acknowledgment
    await expect(page.getByText(/Please acknowledge the data deletion consequences/i)).toBeVisible();
  });

  test('should submit a data deletion request and display confirmation receipt', async ({ page }) => {
    await page.goto('/data-deletion');
    await page.waitForLoadState('networkidle');
    
    const emailInput = page.locator('input[type="email"]');
    const ackCheckbox = page.locator('input[type="checkbox"]');
    const submitBtn = page.getByRole('button', { name: /Submit Deletion Request/i });

    await emailInput.fill('delete_me_playwright@example.com');
    await ackCheckbox.check();
    await submitBtn.click();

    // Confirmation receipt screen
    await expect(page.getByText('Deletion Request Received')).toBeVisible({ timeout: 20000 });
    await expect(page.getByText('delete_me_playwright@example.com')).toBeVisible();
    await expect(page.getByText(/Pending Processing \(30 Days\)/i)).toBeVisible();
    await expect(page.getByText(/Request ID:/i)).toBeVisible();
  });
});

