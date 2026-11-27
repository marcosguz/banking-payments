import { expect, test } from '@playwright/test';
import { accountBalance, minus, paymentCount } from './support/api';
import { fillPaymentForm, openFresh } from './support/ui';

test.describe('uncertain outcomes and read failures', () => {
  test('a lost response after commit is retried with the same key and body, producing a single payment', async ({
    page,
    request,
  }) => {
    const countBefore = await paymentCount(request, 1, 1);
    const balanceBefore = await accountBalance(request, 1, 1);
    const sent: { key: string | null; body: string | null }[] = [];
    let dropNextResponse = true;
    await page.route('**/api/v1/payments', async (route) => {
      sent.push({ key: route.request().headers()['x-idempotency-key'] ?? null, body: route.request().postData() });
      if (dropNextResponse) {
        dropNextResponse = false;
        const response = await route.fetch();

        expect(response.status()).toBe(201);

        await route.abort('connectionreset');
        return;
      }
      await route.continue();
    });
    await openFresh(page, '/payments/new');
    await fillPaymentForm(page, '0001', 'Tech Store', '7.25');
    await page.getByRole('button', { name: 'Continuar' }).click();

    await page.getByRole('button', { name: 'Confirmar pago' }).click();

    await expect(
      page.getByRole('strong').filter({
        hasText: /^Resultado incierto$/,
      }),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Editar' })).toHaveCount(0);
    expect(await paymentCount(request, 1, 1)).toBe(countBefore + 1);

    await page.getByRole('button', { name: 'Reintentar con la misma solicitud' }).click();

    await expect(page.getByRole('heading', { name: 'Pago realizado' })).toBeVisible();
    expect(sent).toHaveLength(2);

    expect(sent[0].key).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);

    expect(sent[0].body).not.toBeNull();
    expect(sent[1].key).toBe(sent[0].key);
    expect(sent[1].body).toBe(sent[0].body);
    expect(await paymentCount(request, 1, 1)).toBe(countBefore + 1);
    expect(await accountBalance(request, 1, 1)).toBe(minus(balanceBefore, '7.25'));
  });

  test('a failed balance refresh after HTTP 201 keeps the receipt and offers a retry', async ({ page }) => {
    await openFresh(page, '/payments/new');
    await fillPaymentForm(page, '0001', 'Supermarket', '2.00');
    await page.getByRole('button', { name: 'Continuar' }).click();
    await page.route('**/api/v1/customers/*/accounts', (route) => route.fulfill({ status: 500, body: '' }));

    await page.getByRole('button', { name: 'Confirmar pago' }).click();

    await expect(page.getByRole('heading', { name: 'Pago realizado' })).toBeVisible();
    await expect(page.getByText('no se pudo actualizar el saldo de la cuenta')).toBeVisible();

    await page.unroute('**/api/v1/customers/*/accounts');
    await page.getByRole('button', { name: 'Reintentar lectura del saldo' }).click();

    await expect(page.getByTestId('confirmed-balance')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Pago realizado' })).toBeVisible();
  });

  test('a backend read failure shows a controlled error and recovers on retry', async ({ page }) => {
    let failing = true;
    await page.route('**/api/v1/customers/*/accounts', (route) =>
      failing ? route.fulfill({ status: 503, body: '' }) : route.continue(),
    );
    await openFresh(page, '/accounts');

    await expect(page.getByText('No se pudieron cargar las cuentas')).toBeVisible();

    failing = false;
    await page.getByRole('button', { name: 'Reintentar' }).click();
    await expect(page.getByRole('cell', { name: '•••• 0001' })).toBeVisible();
  });
});
