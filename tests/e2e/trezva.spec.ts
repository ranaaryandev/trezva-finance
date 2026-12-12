import { expect, test } from '@playwright/test';

const VIEWPORTS = [
  { name: 'small-phone-320', width: 320, height: 640 },
  { name: 'standard-phone-360', width: 360, height: 740 },
  { name: 'large-phone-390', width: 390, height: 844 },
  { name: 'large-mobile-430', width: 430, height: 932 },
  { name: 'phone-landscape-667', width: 667, height: 375 },
  { name: 'small-tablet-600', width: 600, height: 960 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'large-tablet-1024', width: 1024, height: 768 },
  { name: 'small-laptop-1280', width: 1280, height: 800 },
  { name: 'standard-desktop-1440', width: 1440, height: 900 },
  { name: 'large-desktop-1920', width: 1920, height: 1080 }
];

test.describe('Trezva End-to-End Journeys & Responsive Verification', () => {
  test('Journeys 1-8: Setup, onboarding, transactions, budgets, transfers, goals, recurring, backup/restore, offline & PWA', async ({ page, context }) => {
    const consoleErrors: string[] = [];
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    await page.goto('/');

    // Check PWA manifest is linked & valid
    const manifestHref = await page.locator('link[rel="manifest"]').getAttribute('href');
    expect(manifestHref).toBe('./manifest.webmanifest');
    const manifestRes = await page.request.get('/manifest.webmanifest');
    expect(manifestRes.ok()).toBe(true);
    const manifestJson = await manifestRes.json();
    expect(manifestJson.short_name).toBe('Trezva');

    // Landing page -> Create Private Vault
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Know where every rupee goes');
    await page.getByRole('button', { name: /Create Private Vault/i }).click();

    // Create vault
    await page.getByLabel('Profile / Ledger Name').fill('Aryan Vault');
    await page.getByLabel('Password', { exact: true }).fill('vault1234');
    await page.getByLabel(/Confirm Password/i).fill('vault1234');
    await page.getByRole('button', { name: 'Create Vault' }).click();

    // Onboarding
    await expect(page.getByRole('heading', { name: /Welcome to Trezva/i })).toBeVisible();
    await page.getByLabel('Starting Cash Wallet Balance').fill('5000');
    await page.getByLabel('Starting Primary Bank Balance').fill('20000');
    await page.getByRole('button', { name: /Save & Enter Dashboard/i }).click();

    // Verify Total Verified Balance = ₹25,000
    await expect(page.getByText('₹25,000')).toBeVisible();

    // Journey 1: Add Income via Quick Add
    await page.getByRole('button', { name: /Add Entry/i }).click();
    const modal = page.locator('.modal-panel');
    await modal.getByRole('button', { name: 'Income' }).click();
    await modal.getByLabel('Amount', { exact: true }).fill('10000');
    await modal.getByLabel('Description', { exact: true }).fill('Freelance Sprint');
    await modal.getByRole('button', { name: 'Save Transaction' }).click();
    await expect(page.getByText('₹35,000')).toBeVisible();

    // Journey 2: Create Budget & trigger warning + XSS test
    await page.getByRole('button', { name: 'Budgets' }).first().click();
    await page.getByLabel(/Monthly Limit/i).fill('2000');
    await page.getByRole('button', { name: 'Set Budget' }).click();

    await page.getByRole('button', { name: /Add Entry/i }).click();
    await modal.getByRole('button', { name: 'Expense' }).click();
    await modal.getByLabel('Amount', { exact: true }).fill('2200');
    await modal.getByLabel('Description', { exact: true }).fill('<img src=x onerror=window.__xss=1>');
    await modal.getByRole('button', { name: 'Save Transaction' }).click();

    const xssTriggered = await page.evaluate(() => (window as unknown as { __xss?: number }).__xss);
    expect(xssTriggered).toBeUndefined();
    await expect(page.getByText(/Over budget/i)).toBeVisible();

    // Journey 3: Accounts & Transfer
    await page.getByRole('button', { name: 'Accounts & Transfers' }).click();
    await page.getByLabel('Amount', { exact: true }).fill('1000');
    await page.getByRole('button', { name: 'Record Transfer' }).click();
    await expect(page.getByText('Account transfer recorded')).toBeVisible();

    // Journey 4: Savings Goal
    await page.getByRole('button', { name: 'Savings Goals' }).click();
    await page.getByLabel('Goal Name').fill('Emergency Reserve');
    await page.getByLabel(/Target Amount/i).fill('50000');
    await page.getByRole('button', { name: 'Create Goal' }).click();
    await page.getByRole('button', { name: 'Add Contribution' }).click();
    await modal.getByLabel(/Contribution Amount/i).fill('10000');
    await modal.locator('button[type="submit"]').click();
    await expect(page.getByText('20%')).toBeVisible();

    // Journey 5: Recurring Payment due today -> Confirm & Log
    await page.getByRole('button', { name: 'Recurring & Bills' }).click();
    await page.getByLabel('Name', { exact: true }).fill('Fiber Internet');
    await page.getByLabel(/Amount \(INR\)/i).fill('799');
    await page.getByRole('button', { name: 'Add Recurring Schedule' }).click();
    await page.getByRole('button', { name: 'Confirm & Log' }).click();
    await expect(page.getByText('Confirmed & logged')).toBeVisible();

    // Journey 6: Export encrypted JSON backup -> Reset Vault -> Restore Backup
    await page.getByRole('button', { name: 'Settings & Backup' }).click();
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export Encrypted JSON' }).click();
    const download = await downloadPromise;
    const backupPath = await download.path();
    expect(backupPath).toBeTruthy();

    // Lock, Reset, and Restore from backup
    await page.getByRole('button', { name: 'Lock Vault' }).first().click();
    await page.getByRole('button', { name: /Reset \/ Forgot Password/i }).click();
    await modal.getByLabel(/Type RESET to confirm/i).fill('RESET');
    await modal.getByRole('button', { name: /Erase Vault/i }).click();

    await page.getByRole('button', { name: 'Restore Backup' }).click();
    await modal.getByLabel('Backup JSON file').setInputFiles(backupPath!);
    await modal.getByLabel('Backup password').fill('vault1234');
    await modal.getByRole('button', { name: 'Verify & Restore' }).click();
    await expect(page.getByText('Backup verified and restored')).toBeVisible();

    // Journey 7: Offline mode persistence
    await context.setOffline(true);
    await page.getByRole('button', { name: /Add Entry/i }).click();
    await modal.getByRole('button', { name: 'Expense' }).click();
    await modal.getByLabel('Amount', { exact: true }).fill('100');
    await modal.getByLabel('Description', { exact: true }).fill('Offline Tea');
    await modal.getByRole('button', { name: 'Save Transaction' }).click();
    await context.setOffline(false);

    // Reload -> Unlock -> Verify data persisted
    await page.reload();
    await page.getByLabel('Password', { exact: true }).fill('vault1234');
    await page.getByRole('button', { name: 'Unlock Vault' }).click();
    await page.getByRole('button', { name: 'Transactions' }).click();
    await expect(page.getByText('Offline Tea')).toBeVisible();

    expect(consoleErrors).toEqual([]);
  });

  test('Journey 9: Responsive layout check across all 11 viewports (zero horizontal overflow)', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Guest Demo', exact: true }).click();

    const pagesToCheck = ['Dashboard', 'Transactions', 'Accounts & Transfers', 'Budgets', 'Reports & Analytics', 'Settings & Backup'];

    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const pageLabel of pagesToCheck) {
        if (vp.width >= 960) {
          await page.getByRole('button', { name: pageLabel }).click();
        } else {
          if (pageLabel === 'Dashboard') await page.getByRole('button', { name: 'Home' }).click();
          else if (pageLabel === 'Transactions') await page.getByRole('button', { name: 'Ledger' }).click();
          else if (pageLabel === 'Budgets') await page.getByRole('button', { name: 'Budgets' }).click();
          else if (pageLabel === 'Accounts & Transfers') await page.getByRole('button', { name: 'Accounts' }).click();
          else {
            await page.getByRole('button', { name: 'More' }).click();
            await page.locator('.modal-panel').getByRole('button', { name: pageLabel }).click();
          }
        }

        const overflow = await page.evaluate(() => ({
          scrollW: document.documentElement.scrollWidth,
          innerW: window.innerWidth
        }));
        expect(overflow.scrollW, `Horizontal overflow on ${vp.name} (${pageLabel})`).toBeLessThanOrEqual(overflow.innerW);
      }
    }
  });
});
