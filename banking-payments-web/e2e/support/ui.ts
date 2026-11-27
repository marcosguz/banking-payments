import { expect, Page } from '@playwright/test';

export async function chooseOption(page: Page, comboboxName: string, option: string | RegExp): Promise<void> {
  await page.getByRole('combobox', { name: comboboxName, exact: true }).click();

  await page
    .getByRole('option', {
      name: option,
      exact: typeof option === 'string',
    })
    .click();
}

export async function selectCustomer(page: Page, name: string): Promise<void> {
  await chooseOption(page, 'Cliente', name);
  await expect(page).toHaveURL(/\/dashboard$/);
}

export async function openFresh(page: Page, path = '/'): Promise<void> {
  await page.goto(path);
  await page.evaluate(() => sessionStorage.clear());
  await page.goto(path);
}

export async function fillPaymentForm(
  page: Page,
  accountSuffix: string,
  merchant: string,
  amount: string,
): Promise<void> {
  await chooseOption(page, 'Cuenta de origen', new RegExp(accountSuffix));
  await chooseOption(page, 'Comercio', merchant);
  await page.getByLabel('Importe (USD)').fill(amount);
}
