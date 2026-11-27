import { TestBed } from '@angular/core/testing';
import { OperationType } from '../models/operation-type.enum';
import { IdempotencyService } from './idempotency.service';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe('IdempotencyService', () => {
  let service: IdempotencyService;

  beforeEach(() => {
    service = TestBed.inject(IdempotencyService);
  });

  it('creates a UUID v4 key per logical operation and keeps the original request', () => {
    const operation = service.begin(OperationType.Refund, '1', '/payments/7/refunds', '{"customerId":1,"amount":5.00}');

    expect(operation.key).toMatch(UUID_PATTERN);
    expect(operation).toEqual({
      key: operation.key,
      type: OperationType.Refund,
      customerId: '1',
      path: '/payments/7/refunds',
      body: '{"customerId":1,"amount":5.00}',
    });
    expect(service.find(operation.key)).toBe(operation);
    expect(service.hasPending()).toBe(true);
  });

  it('creates a different key for each new operation', () => {
    const first = service.begin(OperationType.Payment, '1', '/payments', '{}');
    const second = service.begin(OperationType.Payment, '1', '/payments', '{}');

    expect(first.key).not.toBe(second.key);
  });

  it('releases an operation once its outcome is known', () => {
    const operation = service.begin(OperationType.Payment, '1', '/payments', '{}');

    service.release(operation.key);

    expect(service.find(operation.key)).toBeUndefined();
    expect(service.hasPending()).toBe(false);
  });
});
