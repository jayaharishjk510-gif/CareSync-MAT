import { test, expect } from '@playwright/test';

test.describe('Authenticated Patient Flows', () => {
  const mockPatient = {
    _id: 'test_patient_e2e_id',
    uid: 'test_patient_e2e_id',
    name: 'Harish Kumar',
    email: 'harish.patient@caresync.com',
    role: 'patient',
    dateOfBirth: '1990-05-15',
    phone: '+91 98765 43210',
    timeZone: 'Asia/Kolkata',
    createdAt: '2026-01-01T00:00:00.000Z',
  };

  test.beforeEach(async ({ page }) => {
    // Prevent service worker from reloading page mid-test
    await page.route('**/sw.js', (route) => route.abort());

    // Inject active patient session into localStorage before page scripts execute
    await page.addInitScript((patientUser) => {
      window.localStorage.setItem('caresync_user', JSON.stringify(patientUser));
      window.localStorage.setItem('caresync_token', `token_${patientUser._id}`);
    }, mockPatient);
  });

  test('should display Patient Dashboard with schedule, stock, and 5-tab dock', async ({ page }) => {
    await page.goto('/dashboard');

    // Header validation
    await expect(page.locator('header')).toContainText('CareSync', { timeout: 15000 });
    await expect(page.getByTitle('Harish Kumar')).toContainText('H', { timeout: 15000 });

    // Hero Greeting
    await expect(page.getByText(/Hello,/i)).toBeVisible({ timeout: 15000 });
    await expect(page.getByText('Stay on track with your medications')).toBeVisible();

    // Today's Schedule Card
    await expect(page.getByText("Today's Schedule")).toBeVisible({ timeout: 15000 });

    // Quick Action Cards
    await expect(page.getByText('Manage Medicines')).toBeVisible();
    await expect(page.getByText('View History')).toBeVisible();
    await expect(page.getByText('Track Stock')).toBeVisible();
    await expect(page.getByText('Caregiver Access')).toBeVisible();

    // Medicine Stock section
    await expect(page.getByText('Medicine Stock')).toBeVisible();

    // Bottom Navigation Dock (5 tabs)
    const bottomNav = page.locator('nav.fixed.bottom-0');
    await expect(bottomNav).toBeVisible();
    await expect(bottomNav.getByRole('link', { name: 'Home' })).toBeVisible();
    await expect(bottomNav.getByRole('link', { name: 'Schedule' })).toBeVisible();
    await expect(bottomNav.getByRole('link', { name: 'Reports' })).toBeVisible();
    await expect(bottomNav.getByRole('link', { name: 'Caregivers' })).toBeVisible();
    await expect(bottomNav.getByRole('link', { name: 'Profile' })).toBeVisible();
  });

  test('should open QR Code Generator with 15-minute countdown on Linked Accounts screen', async ({ page }) => {
    test.setTimeout(60000);
    await page.goto('/linked-accounts');

    // Header & role description
    await expect(page.locator('h1')).toContainText('Linked Accounts');
    await expect(page.getByText('Authorized family members & caregivers')).toBeVisible();
    await expect(page.getByText('Patient-Controlled Privacy & Consent')).toBeVisible();

    // Wait for initial connection list state to stabilize
    await expect(page.getByText(/Active Connections/i)).toBeVisible({ timeout: 10000 });

    // Show QR Code button
    const showQrBtn = page.getByRole('button', { name: 'Show QR Code' });
    await expect(showQrBtn).toBeVisible({ timeout: 10000 });
    await showQrBtn.click();

    // Verify Modal opens
    await expect(page.getByRole('heading', { name: /Invite Caregiver via QR Code/i })).toBeVisible({ timeout: 10000 });

    // Check QR code image is rendered
    const qrImage = page.locator('img[alt="Caregiver Connection QR Code"]');
    await expect(qrImage).toBeVisible({ timeout: 20000 });

    // Verify countdown timer is active (e.g. Expires in 14: or 15:)
    await expect(page.getByText(/Expires in 1[45]:/i)).toBeVisible({ timeout: 20000 });

    // Verify Copy Token option
    await expect(page.getByRole('button', { name: 'Copy', exact: true })).toBeVisible({ timeout: 10000 });
  });

  test('should display Profile settings in view-first mode with Edit, Save, and Cancel on demand', async ({ page }) => {
    await page.goto('/profile');

    await expect(page.locator('h1')).toContainText('Profile & Settings');

    // Read-only text view by default (not input fields)
    await expect(page.getByText('Harish Kumar').first()).toBeVisible();
    await expect(page.getByText('harish.patient@caresync.com').first()).toBeVisible();
    await expect(page.getByText(/15\/05\/1990/).first()).toBeVisible();
    await expect(page.locator('input[value="Harish Kumar"]')).toHaveCount(0);

    // Click "Edit" button
    const editBtn = page.getByRole('button', { name: 'Edit' });
    await expect(editBtn).toBeVisible();
    await editBtn.click();

    // Fields become editable inputs, Edit button replaced by Save and Cancel
    const nameInput = page.locator('input[value="Harish Kumar"]');
    await expect(nameInput).toBeVisible();
    await expect(page.getByRole('button', { name: 'Save' })).toBeVisible();
    const cancelBtn = page.getByRole('button', { name: 'Cancel' });
    await expect(cancelBtn).toBeVisible();

    // Click "Cancel" discards and returns to read-only view
    await cancelBtn.click();
    await expect(page.locator('input[value="Harish Kumar"]')).toHaveCount(0);
    await expect(page.getByText('Harish Kumar').first()).toBeVisible();

    // Linked Accounts shortcut card
    const linkedAccountsShortcut = page.getByRole('link', { name: /View Linked Accounts & QR Code/i });
    await expect(linkedAccountsShortcut).toBeVisible();

    // Legal & Privacy links
    await expect(page.getByRole('link', { name: /Terms & Conditions/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /Privacy Policy/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /Request Data Deletion/i })).toBeVisible();
  });

  test('should allow user to change or switch account role in Profile & Settings', async ({ page }) => {
    await page.goto('/profile');

    // Wait for page to load
    await expect(page.locator('h1')).toContainText('Profile & Settings', { timeout: 15000 });
    await expect(page.getByText('Harish Kumar').first()).toBeVisible({ timeout: 15000 });

    // Verify current role is displayed
    await expect(page.getByText('Account Role', { exact: true })).toBeVisible();
    await expect(page.getByText('Patient').first()).toBeVisible();

    // Verify Quick Role Switch button
    const switchBtn = page.getByRole('button', { name: /Switch to Caregiver/i });
    await expect(switchBtn).toBeVisible();

    // Verify Edit Mode has Account Role selector
    const editBtn = page.getByRole('button', { name: 'Edit' });
    await editBtn.click();

    // Verify Patient & Caregiver options in Edit mode
    const caregiverRoleBtn = page.getByRole('button', { name: /Caregiver Monitor family members/i });
    const patientRoleBtn = page.getByRole('button', { name: /Patient Track personal medications/i });
    await expect(caregiverRoleBtn).toBeVisible();
    await expect(patientRoleBtn).toBeVisible();

    // Switch to Caregiver in Edit mode and save
    await caregiverRoleBtn.click();
    await page.getByRole('button', { name: 'Save' }).click();

    // Role should now be updated to Caregiver
    await expect(page.getByText('Caregiver').first()).toBeVisible();
  });

  test('should render Before/After Food options and timing modes on Medication Form', async ({ page }) => {
    await page.goto('/medications/new');

    // Page title
    await expect(page.locator('h1')).toContainText('Add New Medication', { timeout: 15000 });

    // Verify BEFORE FOOD and AFTER FOOD buttons
    const beforeFoodBtn = page.getByRole('button', { name: /BEFORE FOOD/i });
    const afterFoodBtn = page.getByRole('button', { name: /AFTER FOOD/i });
    await expect(beforeFoodBtn).toBeVisible();
    await expect(afterFoodBtn).toBeVisible();

    // Test clicking AFTER FOOD
    await afterFoodBtn.click();
    await expect(afterFoodBtn).toHaveClass(/amber/);

    // Test clicking BEFORE FOOD
    await beforeFoodBtn.click();
    await expect(beforeFoodBtn).toHaveClass(/emerald/);

    // Verify Timing Options: Routine Slots vs Time Based
    const routineSlotsBtn = page.getByRole('button', { name: /Morning \/ Afternoon \/ Evening \/ Night/i });
    const timeBasedBtn = page.getByRole('button', { name: /Time Based/i });
    await expect(routineSlotsBtn).toBeVisible();
    await expect(timeBasedBtn).toBeVisible();

    // In Routine Slots mode: verify 4 slot options
    await expect(page.getByRole('button', { name: /Morning 08:00/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Afternoon 01:00/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Evening 06:00/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Night 09:00/i })).toBeVisible();

    // Switch to Time Based mode
    await timeBasedBtn.click();
    await expect(page.getByText('Frequency Presets')).toBeVisible();
    await expect(page.getByRole('button', { name: /Add Time/i })).toBeVisible();
  });
});

