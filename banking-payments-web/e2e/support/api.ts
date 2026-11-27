import { APIRequestContext, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';

/**
 * Direct reads against the real backend through the Nginx reverse proxy. Monetary values are extracted as exact
 * lexemes from the raw JSON text, never parsed into binary floating point numbers.
 */
export async function accountBalance(
  request: APIRequestContext,
  customerId: number,
  accountId: number,
): Promise<string> {
  const response = await request.get(`/api/v1/customers/${customerId}/accounts/${accountId}`);
  expect(response.status()).toBe(200);
  const match = /"balance":(-?\d+(?:\.\d+)?)/.exec(await response.text());
  if (match === null) {
    throw new Error('Balance not found in response');
  }
  return match[1];
}

export async function paymentCount(
  request: APIRequestContext,
  customerId: number,
  accountId?: number,
): Promise<number> {
  const filter = accountId === undefined ? '' : `&accountId=${accountId}`;
  const response = await request.get(`/api/v1/customers/${customerId}/payments?page=0&size=1${filter}`);
  expect(response.status()).toBe(200);
  const match = /"totalElements":(\d+)/.exec(await response.text());

  if (match === null) {
    throw new Error('Payment count not found in response');
  }

  return Number(match[1]);
}

export async function createPayment(
  request: APIRequestContext,
  body: { customerId: number; accountId: number; merchantId: number; amount: string },
): Promise<string> {
  const response = await request.post('/api/v1/payments', {
    headers: { 'X-Idempotency-Key': randomUUID(), 'Content-Type': 'application/json' },
    data: `{"customerId":${body.customerId},"accountId":${body.accountId},"merchantId":${body.merchantId},"amount":${body.amount}}`,
  });
  expect(response.status()).toBe(201);
  const match = /"paymentId":(\d+)/.exec(await response.text());
  if (match === null) {
    throw new Error('Payment id not found in response');
  }
  return match[1];
}

/** Formats an exact two-decimal lexeme the way the UI does: "USD 1.234,56". */
export function usd(lexeme: string): string {
  const [integerPart, fractionPart = '00'] = lexeme.split('.');
  const grouped = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `USD ${grouped},${fractionPart.padEnd(2, '0')}`;
}

/** Exact subtraction of two-decimal lexemes using integer cents (BigInt). */
export function minus(left: string, right: string): string {
  return fromCents(toCents(left) - toCents(right));
}

export function plus(left: string, right: string): string {
  return fromCents(toCents(left) + toCents(right));
}

function toCents(lexeme: string): bigint {
  if (!/^-?\d+(?:\.\d{1,2})?$/.test(lexeme)) {
    throw new Error(`Invalid monetary value: ${lexeme}`);
  }

  const negative = lexeme.startsWith('-');
  const absolute = negative ? lexeme.slice(1) : lexeme;

  const [integerPart, fractionPart = ''] = absolute.split('.');

  const cents = BigInt(integerPart) * 100n + BigInt(fractionPart.padEnd(2, '0'));

  return negative ? -cents : cents;
}
function fromCents(cents: bigint): string {
  const negative = cents < 0n;
  const absolute = negative ? -cents : cents;
  const integerPart = absolute / 100n;
  const fractionPart = (absolute % 100n).toString().padStart(2, '0');
  return `${negative ? '-' : ''}${integerPart}.${fractionPart}`;
}
