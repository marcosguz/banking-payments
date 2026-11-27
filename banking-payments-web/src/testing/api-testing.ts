import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { EnvironmentProviders, Provider, provideZonelessChangeDetection } from '@angular/core';
import { ConfirmationService, MessageService } from 'primeng/api';
import { errorInterceptor } from '../app/core/interceptors/error.interceptor';
import { idempotencyInterceptor } from '../app/core/interceptors/idempotency.interceptor';

export const TEST_TRACE_ID = '550e8400-e29b-41d4-a716-446655440000';

export function successBody(rawData: string, uuid = TEST_TRACE_ID): string {
  return (
    `{"header":{"applicationId":"banking-payments-api","uuid":"${uuid}",` +
    `"transactionTime":"2026-11-26T23:30:00Z"},"data":${rawData},"error":null}`
  );
}

export function errorBody(code: string, message: string, details: string, uuid = TEST_TRACE_ID): string {
  return (
    `{"header":{"applicationId":"banking-payments-api","uuid":"${uuid}",` +
    `"transactionTime":"2026-11-26T23:30:00Z"},"data":null,` +
    `"error":{"code":"${code}","message":"${message}","details":"${details}","date":"2026-11-26T23:30:00Z"}}`
  );
}

export function provideApiTesting(): (Provider | EnvironmentProviders)[] {
  return [
    provideZonelessChangeDetection(),
    provideHttpClient(withInterceptors([idempotencyInterceptor, errorInterceptor])),
    provideHttpClientTesting(),
    MessageService,
    ConfirmationService,
  ];
}

export const CUSTOMERS_JSON =
  '[{"customerId":1,"name":"James Wilson","identityDocument":"TEST000001"},' +
  '{"customerId":2,"name":"Emily Carter","identityDocument":"TEST000002"}]';

export function accountsJson(customerId: number, balances: readonly string[]): string {
  return `[${balances
    .map(
      (balance, index) =>
        `{"accountId":${customerId * 10 + index + 1},"customerId":${customerId},` +
        `"accountNumber":"10000000${customerId}${index + 1}","balance":${balance},"currency":"USD"}`,
    )
    .join(',')}]`;
}

export const MERCHANTS_JSON = '[{"merchantId":1,"name":"Tech Store"},{"merchantId":2,"name":"Supermarket"}]';

export function paymentJson(overrides: Partial<Record<string, string>> = {}): string {
  const fields: Record<string, string> = {
    paymentId: '7',
    customerId: '1',
    accountId: '11',
    merchantId: '2',
    merchantName: '"Supermarket"',
    amount: '150.00',
    refundedAmount: '0.00',
    refundableAmount: '150.00',
    currency: '"USD"',
    status: '"COMPLETED"',
    paymentDate: '"2026-11-26T23:30:00Z"',
    ...overrides,
  };
  return `{${Object.entries(fields)
    .map(([key, value]) => `"${key}":${value}`)
    .join(',')}}`;
}

export function pageJson(rawContent: string, page: number, size: number, totalElements: number): string {
  const totalPages = Math.ceil(totalElements / size);
  return (
    `{"content":${rawContent},"page":${page},"size":${size},"totalElements":${totalElements},` +
    `"totalPages":${totalPages},"first":${page === 0},"last":${page >= totalPages - 1}}`
  );
}
