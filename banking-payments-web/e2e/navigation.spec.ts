import { expect, test } from '@playwright/test';
import { openFresh } from './support/ui';

test.describe('navigation, reverse proxy, responsive layout and keyboard', () => {
  for (const [path, heading] of [
    ['/dashboard', 'Resumen financiero'],
    ['/accounts', 'Mis cuentas'],
    ['/accounts/1', 'Detalle de cuenta'],
    ['/payments', 'Historial de pagos'],
    ['/payments/new', 'Realizar pago'],
    ['/movements', 'Movimientos'],
  ] as const) {
    test(`direct reload of ${path} is served by Nginx`, async ({ page }) => {
      await openFresh(page, path);
      await page.reload();

      await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
    });
  }

  test('unknown routes show the 404 page', async ({ page }) => {
    await openFresh(page, '/unknown/route');

    await expect(page.getByText('Página no encontrada').first()).toBeVisible();
    await page.getByRole('button', { name: 'Ir al Dashboard' }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
  });

  test('API errors pass through the proxy as JSON envelopes, never as index.html', async ({ request }) => {
    const response = await request.get('/api/v1/does-not-exist');

    expect(response.status()).toBe(404);
    expect(response.headers()['content-type']).toContain('application/json');
    expect(await response.text()).toContain('"Resource not found"');
  });

  test('the sidebar collapses on mobile and can be opened', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await openFresh(page, '/dashboard');

    const sidebar = page.getByRole('complementary', {
      name: 'Navegación principal',
    });

    const movementsLink = sidebar.getByRole('link', {
      name: 'Movimientos',
      exact: true,
    });

    await expect(movementsLink).toBeHidden();

    await page.getByRole('button', { name: 'Abrir o cerrar menú' }).click();

    await expect(movementsLink).toBeVisible();

    await movementsLink.click();

    await expect(page).toHaveURL(/\/movements$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Movimientos' })).toBeVisible();
  });

  test('works on tablet and wide desktop widths', async ({ page }) => {
    for (const width of [768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await openFresh(page, '/dashboard');
      await expect(page.getByTestId('total-balance')).toBeVisible();
    }
  });

  test('essential navigation is usable with the keyboard', async ({ page }) => {
    await openFresh(page, '/dashboard');
    await expect(page.getByTestId('total-balance')).toBeVisible();

    await page
      .getByRole('complementary', {
        name: 'Navegación principal',
      })
      .getByRole('link', {
        name: 'Realizar pago',
        exact: true,
      })
      .focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/payments\/new$/);

    await page.getByLabel('Importe (USD)').focus();
    await page.keyboard.type('1.00');
    await page.keyboard.press('Enter');
    await expect(page.getByText('Seleccione la cuenta de origen.')).toBeVisible();
  });
});
