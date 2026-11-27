import { expect, test } from '@playwright/test';
import { accountBalance, createPayment, plus, usd } from './support/api';
import { chooseOption, openFresh } from './support/ui';

test.describe('refunds', () => {
  test('partial refund, total refund of the remainder and movements of the source account', async ({
    page,
    request,
  }) => {
    const paymentId = await createPayment(request, { customerId: 1, accountId: 2, merchantId: 1, amount: '100.00' });
    const balanceAfterPayment = await accountBalance(request, 1, 2);
    await openFresh(page, `/payments/${paymentId}`);
    await expect(page.getByTestId('detail-refundable')).toHaveText('USD 100,00');

    // Partial refund
    await page.getByRole('button', { name: 'Registrar devolución' }).click();
    await page.getByText('Parcial', { exact: true }).click();
    await page.getByLabel('Importe a devolver (USD)').fill('30.50');
    await page.getByRole('button', { name: 'Continuar' }).click();
    await page.getByRole('button', { name: 'Confirmar devolución' }).click();
    await expect(page.getByRole('heading', { name: 'Devolución registrada' })).toBeVisible();
    await page.getByRole('button', { name: 'Cerrar' }).click();

    await expect(page.getByTestId('detail-refundable')).toHaveText('USD 69,50');
    await expect(page.getByText('Parcialmente devuelto')).toBeVisible();

    // Total refund of the remainder (autocompleted)
    await page.getByRole('button', { name: 'Registrar devolución' }).click();
    await expect(page.getByLabel('Importe a devolver (USD)')).toHaveValue('69.50');
    await page.getByRole('button', { name: 'Continuar' }).click();
    await page.getByRole('button', { name: 'Confirmar devolución' }).click();
    await expect(page.getByRole('heading', { name: 'Devolución registrada' })).toBeVisible();
    await page.getByRole('button', { name: 'Cerrar' }).click();

    await expect(page.getByTestId('detail-refundable')).toHaveText('USD 0,00');
    await expect(page.getByText('Devuelto completamente').first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Registrar devolución' })).toHaveCount(0);
    await expect(page.getByTestId('refund-row')).toHaveCount(2);
    expect(await accountBalance(request, 1, 2)).toBe(plus(balanceAfterPayment, '100.00'));

    // Movements of the source account
    await page.goto('/movements');
    await expect(
      page.getByRole('heading', {
        name: 'Seleccione una cuenta',
        exact: true,
      }),
    ).toBeVisible();
    await chooseOption(page, 'Cuenta (obligatoria)', /0002/);
    await expect(page.getByTestId('movements-balance')).toContainText(usd(plus(balanceAfterPayment, '100.00')));
    await expect(page.getByTestId('movement-row').nth(0)).toContainText('+ USD 69,50');
    await expect(page.getByTestId('movement-row').nth(1)).toContainText('+ USD 30,50');
    await expect(page.getByTestId('movement-row').nth(2)).toContainText('- USD 100,00');
  });
});
