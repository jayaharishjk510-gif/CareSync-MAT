import { test, expect } from '@playwright/test';

test.describe('Authenticated Caregiver Flows', () => {
  const mockCaregiver = {
    _id: 'test_caregiver_e2e_id',
    uid: 'test_caregiver_e2e_id',
    name: 'Anjali Sharma',
    email: 'anjali.caregiver@caresync.com',
    role: 'caregiver',
    phone: '+91 91234 56789',
    timeZone: 'Asia/Kolkata',
    createdAt: '2026-01-01T00:00:00.000Z',
  };

  test.beforeEach(async ({ page }) => {
    // Prevent service worker from reloading page mid-test
    await page.route('**/sw.js', (route) => route.abort());

    // Inject active caregiver session into localStorage before navigation
    await page.addInitScript((caregiverUser) => {
      window.localStorage.setItem('caresync_user', JSON.stringify(caregiverUser));
      window.localStorage.setItem('caresync_token', `token_${caregiverUser._id}`);
    }, mockCaregiver);
  });

  test('should display Caregiver Dashboard with monitoring tools and action link to QR Scanner', async ({ page }) => {
    await page.goto('/caregiver-dashboard');

    // Header validation with Caregiver initial
    await expect(page.locator('header')).toContainText('CareSync');
    await expect(page.getByTitle('Anjali Sharma')).toContainText('A');

    // Verify empty state or patient list has QR connection button
    const qrScanBtn = page.getByRole('link', { name: /Scan Patient QR Code|Manage Links/i });
    await expect(qrScanBtn).toBeVisible();

    // Verify 5-tab bottom navigation dock
    const bottomNav = page.locator('nav.fixed.bottom-0');
    await expect(bottomNav).toBeVisible();
    await expect(bottomNav.getByRole('link', { name: 'Home' })).toBeVisible();
    await expect(bottomNav.getByRole('link', { name: 'Patients' })).toBeVisible();
    await expect(bottomNav.getByRole('link', { name: 'Profile' })).toBeVisible();
  });

  test('should open QR Scanner modal with Manual Entry fallback on Linked Accounts', async ({ page }) => {
    await page.goto('/linked-accounts');

    // Caregiver view should show "Connected patients under your care"
    await expect(page.locator('h1')).toContainText('Linked Accounts');
    await expect(page.getByText('Connected patients under your care')).toBeVisible();

    // Click "Scan QR Code" button
    const scanQrBtn = page.getByRole('button', { name: /Scan QR Code/i });
    await expect(scanQrBtn).toBeVisible();
    await scanQrBtn.click();

    // Verify modal opens with Camera and Manual Entry tabs
    const manualTab = page.getByRole('button', { name: 'Enter Code Manually' });
    await expect(manualTab).toBeVisible({ timeout: 10000 });

    // Switch to manual input tab
    await manualTab.click({ force: true });

    // Manual input field and submit button
    const tokenInput = page.locator('input[placeholder*="cs_"]');
    await expect(tokenInput).toBeVisible();
    await expect(page.getByRole('button', { name: /Connect to Patient/i })).toBeVisible();
  });

  test('should display Caregivers page customized for Caregiver role with Linked Patients', async ({ page }) => {
    await page.goto('/caregivers');

    // Header & Hero
    await expect(page.locator('h1')).toContainText('Patients');
    await expect(page.locator('h2', { hasText: /Your (Care Network|Linked Patients)/i })).toBeVisible();

    // Section title should adapt to Linked Patients for caregiver role
    await expect(page.locator('h3', { hasText: /Linked Patients/i })).toBeVisible();

    // Link with QR button should be visible
    const scanQrLink = page.getByRole('link', { name: /QR/i });
    await expect(scanQrLink).toBeVisible();
  });
});
