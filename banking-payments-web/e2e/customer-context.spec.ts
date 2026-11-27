import { expect, test } from '@playwright/test';
import { accountBalance, plus, usd } from './support/api';
import { openFresh, selectCustomer } from './support/ui';

test.describe('customer context', () => {
  test('selects the first customer on a first visit, isolates data on change and restores it on reload', async ({
    page,
    request,
  }) => {
    await openFresh(page);

    const customerSelector = page.getByRole('combobox', {
      name: 'Cliente',
      exact: true,
    });

    const accountCards = page.getByTestId('account-card');

    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(customerSelector).toContainText('James Wilson');

    await expect(accountCards.filter({ hasText: '0001' })).toBeVisible();

    await expect(accountCards.filter({ hasText: '0002' })).toBeVisible();

    await selectCustomer(page, 'Emily Carter');

    const expectedTotal = plus(await accountBalance(request, 2, 3), await accountBalance(request, 2, 4));

    await expect(page.getByTestId('total-balance')).toHaveText(usd(expectedTotal));

    await expect(accountCards).toHaveCount(2);

    await expect(accountCards.filter({ hasText: '0003' })).toBeVisible();

    await expect(accountCards.filter({ hasText: '0004' })).toBeVisible();

    await expect(accountCards.filter({ hasText: '0001' })).toHaveCount(0);

    await expect(accountCards.filter({ hasText: '0002' })).toHaveCount(0);

    await page.reload();

    await expect(customerSelector).toContainText('Emily Carter');

    await expect(accountCards.filter({ hasText: '0004' })).toBeVisible();

    await expect(accountCards.filter({ hasText: '0001' })).toHaveCount(0);
  });

  test('replaces a stored customer that no longer exists with the first one', async ({ page }) => {
    await page.goto('/');

    await page.evaluate(() => sessionStorage.setItem('banking-payments.customerId', '999999'));

    await page.reload();

    await expect(
      page.getByRole('combobox', {
        name: 'Cliente',
        exact: true,
      }),
    ).toContainText('James Wilson');

    expect(await page.evaluate(() => sessionStorage.getItem('banking-payments.customerId'))).toBe('1');
  });
});
