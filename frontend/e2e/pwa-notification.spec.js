import { test, expect } from '@playwright/test';

test.describe('PWA Test Notifications', () => {
  test.beforeEach(async ({ page, context }) => {
    // Prevent service worker from reloading page mid-test
    await page.route('**/sw.js', (route) => route.abort());

    // Grant notification permissions in browser context
    await context.grantPermissions(['notifications']).catch(() => {});

    // Seed mock patient login session and mock Notification API if needed
    await page.addInitScript(() => {
      localStorage.setItem('caresync_token', 'test-pwa-token');
      localStorage.setItem(
        'caresync_user',
        JSON.stringify({
          _id: 'user-pwa-test-01',
          uid: 'user-pwa-test-01',
          email: 'pwa.patient@caresync.com',
          name: 'PWA Tester',
          role: 'patient',
          dateOfBirth: '1992-08-20T00:00:00.000Z'
        })
      );

      // Ensure Notification permission is granted in headless browser
      if (typeof window !== 'undefined') {
        if (!window.Notification) {
          window.Notification = class MockNotification {
            constructor(title, options) {
              this.title = title;
              this.options = options;
            }
            static get permission() {
              return 'granted';
            }
            static requestPermission() {
              return Promise.resolve('granted');
            }
          };
        } else {
          try {
            Object.defineProperty(window.Notification, 'permission', {
              get: () => 'granted',
              configurable: true
            });
          } catch (_) {}
        }
      }
    });
  });

  test('should render PWA & Device Notifications card in Profile and trigger test notification', async ({ page }) => {
    await page.goto('/profile');

    // Verify PWA Notification section heading
    await expect(page.getByText('PWA & Device Notifications')).toBeVisible();
    await expect(page.getByText(/Real-time dose alarms and refill reminders/i)).toBeVisible();

    // Verify status pill
    await expect(page.getByText(/Active & Allowed|Permission Needed/i)).toBeVisible();

    // Verify "Send Test Notification" button
    const testNotifBtn = page.getByRole('button', { name: /Send Test Notification/i });
    await expect(testNotifBtn).toBeVisible();

    // Click Send Test Notification
    await testNotifBtn.click();

    // Verify success feedback message or toast
    await expect(
      page.getByText(/PWA test notification sent to your device!|Test notification triggered successfully!/i).first()
    ).toBeVisible({ timeout: 10000 });
  });

  test('should render Send Test Notification button in Notification History and trigger it', async ({ page }) => {
    await page.goto('/notifications');

    await expect(page.locator('h1')).toContainText('Notification History');

    // Header action button
    const headerTestBtn = page.getByRole('button', { name: /Send Test Notification/i });
    await expect(headerTestBtn).toBeVisible();

    await headerTestBtn.click();

    // Verify success toast
    await expect(page.getByText(/PWA test notification sent to your device!/i)).toBeVisible({
      timeout: 10000
    });
  });

  test('should schedule a medication and dispatch dose notification when scheduled time arrives', async ({ page }) => {
    const uniqueMedName = `AlarmMed_${Date.now()}`;
    await page.addInitScript(() => {
      window.__firedNotifications = [];
      window.Notification = class TrackedNotification {
        constructor(title, options) {
          this.title = title;
          this.options = options;
          window.__firedNotifications.push({ title, body: options?.body, tag: options?.tag });
        }
        static get permission() {
          return 'granted';
        }
        static requestPermission() {
          return Promise.resolve('granted');
        }
      };
    });

    // Visit Today Doses and confirm notification status UI loads cleanly
    await page.goto('/today');
    await expect(page.locator('h1')).toContainText('Reminders & Adherence', { timeout: 15000 });

    // Create a medication scheduled for the current HH:mm so it triggers immediately
    const now = new Date();
    const currentHHMM = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    await page.goto('/medications/new');
    await expect(page.locator('h1')).toContainText('Add New Medication', { timeout: 15000 });
    await page.fill('input[name="name"]', uniqueMedName);
    await page.getByRole('button', { name: /Time Based/i }).click();

    const timeInput = page.locator('input[type="time"]');
    await timeInput.fill(currentHHMM);
    await page.getByRole('button', { name: /Add Time/i }).click();
    await page.getByRole('button', { name: /Save Medication/i }).click();

    // Should navigate to /medications and trigger the scheduled dose alert
    await expect(page).toHaveURL(/\/medications/, { timeout: 15000 });

    // Wait specifically for this medication's scheduled notification to dispatch
    await expect
      .poll(
        async () => {
          return await page.evaluate(
            (name) => (window.__firedNotifications || []).some((n) => n.body && n.body.includes(name)),
            uniqueMedName
          );
        },
        { timeout: 20000 }
      )
      .toBe(true);
  });
});
