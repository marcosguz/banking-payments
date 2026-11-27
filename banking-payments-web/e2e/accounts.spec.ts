import { expect, test } from '@playwright/test';
import { accountBalance, usd } from './support/api';
import { chooseOption, openFresh } from './support/ui';

test.describe('accounts and merchants', () => {
  test('lists accounts with confirmed balances and opens an account detail', async ({ page, request }) => {
    const balance = await accountBalance(request, 1, 2);
    await openFresh(page, '/accounts');

    await expect(page.getByRole('heading', { name: 'Mis cuentas' })).toBeVisible();
    await expect(page.getByRole('cell', { name: '•••• 0002' })).toBeVisible();

    await page.getByRole('button', { name: 'Ver detalle de la cuenta' }).nth(1).click();

    await expect(page).toHaveURL(/\/accounts\/2$/);
    await expect(page.getByTestId('account-balance')).toHaveText(usd(balance));
  });

  test('shows a controlled message for an account of another customer', async ({ page }) => {
    await openFresh(page, '/accounts/3');

    await expect(page.getByText('Cuenta no disponible')).toBeVisible();
  });

  test('populates the merchant selector from the API', async ({ page }) => {
    await openFresh(page, '/payments/new');

    await page.getByRole('combobox', { name: 'Comercio' }).click();

    for (const merchant of ['Tech Store', 'Supermarket', 'Digital Services', 'Energy Services', 'Telecommunications']) {
      await expect(page.getByRole('option', { name: merchant })).toBeVisible();
    }
    await page.getByRole('option', { name: 'Supermarket' }).click();
    await chooseOption(page, 'Cuenta de origen', /0001/);
  });
});
