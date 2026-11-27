import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { ApiSuccess } from '../models/api-envelope.model';
import { ApiError } from '../models/api-error.model';
import { OperationType } from '../models/operation-type.enum';
import { FinancialOperation } from './financial-operation';
import { IdempotencyService, PendingOperation } from './idempotency.service';

interface Sent {
  readonly operation: PendingOperation;
  readonly response: Subject<ApiSuccess<string>>;
}

describe('FinancialOperation', () => {
  let idempotency: IdempotencyService;
  let sent: Sent[];
  let operation: FinancialOperation<string>;

  const success: ApiSuccess<string> = {
    data: 'ok',
    header: { applicationId: 'banking-payments-api', uuid: 'trace-1', transactionTime: '2026-11-26T23:30:00Z' },
  };

  beforeEach(() => {
    idempotency = TestBed.inject(IdempotencyService);
    sent = [];
    operation = new FinancialOperation<string>(idempotency, (pending) => {
      const response = new Subject<ApiSuccess<string>>();
      sent.push({ operation: pending, response });
      return response;
    });
  });

  function submit(): void {
    operation.submit(OperationType.Payment, '1', '/payments', '{"amount":10.00}');
  }

  function createRefundOperation(): FinancialOperation<string> {
    return new FinancialOperation<string>(idempotency, (pending) => {
      const response = new Subject<ApiSuccess<string>>();
      sent.push({ operation: pending, response });
      return response;
    });
  }

  it('sends a single request even if submitted twice while in flight', () => {
    submit();
    submit();

    expect(sent.length).toBe(1);
    expect(operation.status()).toBe('submitting');
    expect(operation.locked()).toBe(true);
  });

  it('confirms the operation on success and releases its key', () => {
    submit();

    sent[0].response.next(success);

    expect(operation.status()).toBe('succeeded');
    expect(operation.result()).toEqual(success);
    expect(idempotency.hasPending()).toBe(false);
  });

  it.each([
    [500, 'server'],
    [503, 'unavailable'],
    [0, 'network'],
  ])('keeps an HTTP %s outcome as uncertain and retries with the same key and body', (status, kind) => {
    submit();
    sent[0].response.error(new HttpErrorResponse({ status }));

    expect(operation.status()).toBe('uncertain');
    expect(operation.error()?.kind).toBe(kind);
    expect(idempotency.hasPending()).toBe(true);

    submit();
    expect(sent.length).toBe(1);

    operation.retry();
    expect(sent.length).toBe(2);
    expect(sent[1].operation).toBe(sent[0].operation);
    expect(sent[1].operation.key).toBe(sent[0].operation.key);
    expect(sent[1].operation.body).toBe('{"amount":10.00}');
  });

  it('treats a timeout as uncertain', () => {
    submit();
    sent[0].response.error(new ApiError('timeout', null));

    expect(operation.status()).toBe('uncertain');
  });

  it.each([400, 404, 409, 422])('treats HTTP %s as a definitive rejection and frees the key', (status) => {
    submit();
    sent[0].response.error(new HttpErrorResponse({ status }));

    expect(operation.status()).toBe('rejected');
    expect(idempotency.hasPending()).toBe(false);

    operation.reset();
    submit();
    expect(sent[1].operation.key).not.toBe(sent[0].operation.key);
  });

  it('preserves the original operation and idempotency key after an uncertain outcome', () => {
    submit();

    const originalOperation = sent[0].operation;

    sent[0].response.error(new HttpErrorResponse({ status: 500 }));

    operation.reset();

    expect(operation.status()).toBe('uncertain');
    expect(operation.locked()).toBe(true);
    expect(operation.operation()).toBe(originalOperation);
    expect(idempotency.hasPending()).toBe(true);
    expect(idempotency.find(originalOperation.key)).toBe(originalOperation);
  });

  it('prevents a new submission while the original operation remains uncertain', () => {
    submit();

    const originalOperation = sent[0].operation;

    sent[0].response.error(new HttpErrorResponse({ status: 500 }));

    submit();

    expect(sent).toHaveLength(1);
    expect(operation.status()).toBe('uncertain');
    expect(operation.operation()).toBe(originalOperation);
    expect(idempotency.hasPending()).toBe(true);
    expect(idempotency.pendingOperations()).toHaveLength(1);
  });

  it('preserves the original operation across repeated uncertain outcomes', () => {
    submit();

    const originalOperation = sent[0].operation;

    sent[0].response.error(new HttpErrorResponse({ status: 500 }));

    operation.retry();

    expect(sent).toHaveLength(2);
    expect(sent[1].operation).toBe(originalOperation);

    sent[1].response.error(new HttpErrorResponse({ status: 503 }));

    expect(operation.status()).toBe('uncertain');
    expect(operation.locked()).toBe(true);
    expect(idempotency.hasPending()).toBe(true);
    expect(idempotency.find(originalOperation.key)).toBe(originalOperation);
    expect(idempotency.pendingOperations()).toHaveLength(1);
  });

  it('blocks a refund while a payment is in flight', () => {
    const refund = createRefundOperation();

    submit();

    refund.submit(OperationType.Refund, '1', '/payments/7/refunds', '{"amount":5.00}');

    expect(sent).toHaveLength(1);
    expect(operation.status()).toBe('submitting');
    expect(refund.status()).toBe('idle');
    expect(refund.operation()).toBeNull();
    expect(idempotency.pendingOperations()).toHaveLength(1);
  });

  it('blocks a refund while a payment remains uncertain', () => {
    const refund = createRefundOperation();

    submit();

    const originalOperation = sent[0].operation;

    sent[0].response.error(new HttpErrorResponse({ status: 500 }));

    refund.submit(OperationType.Refund, '1', '/payments/7/refunds', '{"amount":5.00}');

    expect(sent).toHaveLength(1);
    expect(operation.status()).toBe('uncertain');
    expect(refund.status()).toBe('idle');
    expect(idempotency.find(originalOperation.key)).toBe(originalOperation);
    expect(idempotency.pendingOperations()).toHaveLength(1);
  });

  it('blocks a payment while a refund remains uncertain', () => {
    const refund = createRefundOperation();

    refund.submit(OperationType.Refund, '1', '/payments/7/refunds', '{"amount":5.00}');

    const originalOperation = sent[0].operation;

    sent[0].response.error(new HttpErrorResponse({ status: 503 }));

    submit();

    expect(sent).toHaveLength(1);
    expect(refund.status()).toBe('uncertain');
    expect(operation.status()).toBe('idle');
    expect(idempotency.find(originalOperation.key)).toBe(originalOperation);
    expect(idempotency.pendingOperations()).toHaveLength(1);
  });

  it('allows a refund after the pending payment is successfully resolved', () => {
    const refund = createRefundOperation();

    submit();

    const originalOperation = sent[0].operation;

    sent[0].response.error(new HttpErrorResponse({ status: 500 }));

    operation.retry();

    expect(sent[1].operation).toBe(originalOperation);

    sent[1].response.next(success);

    expect(operation.status()).toBe('succeeded');
    expect(idempotency.hasPending()).toBe(false);

    refund.submit(OperationType.Refund, '1', '/payments/7/refunds', '{"amount":5.00}');

    expect(sent).toHaveLength(3);
    expect(refund.status()).toBe('submitting');
    expect(sent[2].operation.type).toBe(OperationType.Refund);
    expect(sent[2].operation.key).not.toBe(originalOperation.key);
    expect(idempotency.pendingOperations()).toHaveLength(1);
  });

  it('allows a refund after a payment receives a definitive rejection', () => {
    const refund = createRefundOperation();

    submit();

    const originalOperation = sent[0].operation;

    sent[0].response.error(new HttpErrorResponse({ status: 422 }));

    expect(operation.status()).toBe('rejected');
    expect(idempotency.hasPending()).toBe(false);

    refund.submit(OperationType.Refund, '1', '/payments/7/refunds', '{"amount":5.00}');

    expect(sent).toHaveLength(2);
    expect(refund.status()).toBe('submitting');
    expect(sent[1].operation.key).not.toBe(originalOperation.key);
    expect(idempotency.pendingOperations()).toHaveLength(1);
  });
});
