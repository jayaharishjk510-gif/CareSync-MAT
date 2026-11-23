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
});
