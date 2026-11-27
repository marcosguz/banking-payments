import { expect, test } from '@playwright/test';
import { accountBalance, createPayment, minus, paymentCount, usd } from './support/api';
import { chooseOption, fillPaymentForm, openFresh, selectCustomer } from './support/ui';

test.describe('payments', () => {
  test('completes the three-step payment and updates balance and history', async ({ page, request }) => {
    const before = await accountBalance(request, 1, 1);
    const countBefore = await paymentCount(request, 1);
    await openFresh(page, '/payments/new');

    await fillPaymentForm(page, '0001', 'Supermarket', '123.45');
    await expect(page.getByTestId('estimated-balance')).toContainText(usd(minus(before, '123.45')));
    await page.getByRole('button', { name: 'Continuar' }).click();
    await expect(page.getByRole('heading', { name: 'Confirme el pago' })).toBeVisible();
    expect(await paymentCount(request, 1)).toBe(countBefore);

    await page.getByRole('button', { name: 'Confirmar pago' }).click();

    await expect(page.getByRole('heading', { name: 'Pago realizado' })).toBeVisible();
    await expect(page.getByTestId('receipt-amount')).toHaveText('USD 123,45');
    await expect(page.getByTestId('receipt-reference')).toHaveText(/^[0-9a-f-]{36}$/);
    await expect(page.getByTestId('confirmed-balance')).toContainText(usd(minus(before, '123.45')));
    expect(await accountBalance(request, 1, 1)).toBe(minus(before, '123.45'));
    expect(await paymentCount(request, 1)).toBe(countBefore + 1);

    await page.getByRole('link', { name: 'Historial de pagos' }).click();
    await expect(page.getByTestId('payment-row').first()).toContainText('USD 123,45');
  });

  test('blocks an amount above the known balance in the interface', async ({ page }) => {
    await openFresh(page, '/');
    await selectCustomer(page, 'Michael Anderson');
    await page.goto('/payments/new');

    await fillPaymentForm(page, '0005', 'Tech Store', '0.01');
    await page.getByRole('button', { name: 'Continuar' }).click();

    await expect(page.getByText('El importe supera el saldo disponible de la cuenta.')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Confirme el pago' })).toHaveCount(0);
  });

  test('handles the backend rejection when the balance changed after the confirmation step', async ({
    page,
    request,
  }) => {
    await openFresh(page, '/');
    await selectCustomer(page, 'Emily Carter');
    await page.goto('/payments/new');
    const balance = await accountBalance(request, 2, 4);
    await fillPaymentForm(page, '0004', 'Energy Services', balance);
    await page.getByRole('button', { name: 'Continuar' }).click();

    await createPayment(request, { customerId: 2, accountId: 4, merchantId: 4, amount: '1.00' });
    await page.getByRole('button', { name: 'Confirmar pago' }).click();

    await expect(page.getByText('El pago fue rechazado')).toBeVisible();
    await expect(
      page.getByText('Saldo insuficiente: el importe supera el saldo disponible de la cuenta.', { exact: true }),
    ).toBeVisible();
    expect(await accountBalance(request, 2, 4)).toBe(minus(balance, '1.00'));
  });

  test('rejects invalid amounts without rounding them', async ({ page }) => {
    await openFresh(page, '/payments/new');
    await fillPaymentForm(page, '0001', 'Supermarket', '10.005');

    await page.getByRole('button', { name: 'Continuar' }).click();

    await expect(page.getByText('El importe admite como máximo dos decimales; no se redondea.')).toBeVisible();
    await expect(page.getByLabel('Importe (USD)')).toHaveValue('10.005');
  });

  test('a double click on confirm produces a single payment', async ({ page, request }) => {
    const countBefore = await paymentCount(request, 1, 2);
    await openFresh(page, '/payments/new');
    await fillPaymentForm(page, '0002', 'Digital Services', '5.00');
    await page.getByRole('button', { name: 'Continuar' }).click();

    await page.getByRole('button', { name: 'Confirmar pago' }).dblclick();

    await expect(page.getByRole('heading', { name: 'Pago realizado' })).toBeVisible();
    expect(await paymentCount(request, 1, 2)).toBe(countBefore + 1);
  });

  test('paginates the history on the server and filters by account', async ({ page, request }) => {
    for (let index = 0; index < 11; index++) {
      await createPayment(request, { customerId: 1, accountId: 2, merchantId: 5, amount: '1.00' });
    }
    const total = await paymentCount(request, 1);
    const totalForAccount = await paymentCount(request, 1, 2);
    await openFresh(page, '/payments');

    await expect(page.getByText(`de ${total} pagos`)).toBeVisible();
    await page
      .getByRole('combobox', { name: 'Filas por página' })
      .or(page.locator('.p-paginator-rpp-dropdown'))
      .first()
      .click();
    await page.getByRole('option', { name: '10', exact: true }).click();
    await expect(page.getByTestId('payment-row')).toHaveCount(10);

    await chooseOption(page, 'Cuenta', /0002/);

    await expect(page.getByText(`de ${totalForAccount} pagos`)).toBeVisible();
    await expect(page.getByText('1 - 10')).toBeVisible();
  });
});
