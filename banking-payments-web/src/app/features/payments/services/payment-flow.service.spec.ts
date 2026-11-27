import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  accountsJson,
  CUSTOMERS_JSON,
  errorBody,
  paymentJson,
  provideApiTesting,
  successBody,
} from '../../../../testing/api-testing';
import { IDEMPOTENCY_HEADER } from '../../../core/interceptors/idempotency.interceptor';
import { CustomerContextService } from '../../../core/services/customer-context.service';
import { IdempotencyService } from '../../../core/services/idempotency.service';
import { toMoney } from '../../../shared/utils/money.utils';
import { PaymentDraft } from '../models/payment-draft.model';
import { PaymentFlowService } from './payment-flow.service';
import { NotificationService } from '../../../core/services/notification.service';

describe('PaymentFlowService', () => {
  let controller: HttpTestingController;
  let flow: PaymentFlowService;

  const draft: PaymentDraft = {
    request: { customerId: '1', accountId: '11', merchantId: '2', amount: toMoney('40.00') },
    customerName: 'James Wilson',
    accountNumber: '1000000011',
    merchantName: 'Supermarket',
    availableBalance: toMoney('100.00'),
    estimatedBalance: toMoney('60.00'),
  };

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: provideApiTesting() });
    controller = TestBed.inject(HttpTestingController);
    const context = TestBed.inject(CustomerContextService);
    context.initialize();
    controller.expectOne('/api/v1/customers').flush(successBody(CUSTOMERS_JSON));
    flow = TestBed.inject(PaymentFlowService);
    TestBed.tick();
  });

  afterEach(() => {
    controller.verify();
    sessionStorage.clear();
  });

  it('sends one POST on double submission and refreshes balances after HTTP 201', () => {
    flow.submit(draft);
    flow.submit(draft);

    const post = controller.expectOne('/api/v1/payments');
    post.flush(successBody(paymentJson({ amount: '40.00' })), { status: 201, statusText: 'Created' });
    TestBed.tick();

    expect(flow.operation.status()).toBe('succeeded');
    controller.expectOne('/api/v1/customers/1/accounts').flush(successBody(accountsJson(1, ['60.00'])));
  });

  it('retries an uncertain payment with exactly the same key and body', () => {
    flow.submit(draft);
    const first = controller.expectOne('/api/v1/payments');
    first.flush(errorBody('500', 'Internal server error', 'unexpected'), { status: 500, statusText: 'Error' });
    TestBed.tick();
    expect(flow.operation.status()).toBe('uncertain');
    expect(TestBed.inject(IdempotencyService).hasPending()).toBe(true);

    flow.operation.retry();
    const second = controller.expectOne('/api/v1/payments');

    expect(second.request.headers.get(IDEMPOTENCY_HEADER)).toBe(first.request.headers.get(IDEMPOTENCY_HEADER));
    expect(second.request.body).toBe(first.request.body);
    second.flush(successBody(paymentJson({ amount: '40.00' }), 'replay-trace'), { status: 201, statusText: 'Created' });
    TestBed.tick();
    expect(flow.operation.result()?.header.uuid).toBe('replay-trace');
    controller.expectOne('/api/v1/customers/1/accounts').flush(successBody(accountsJson(1, ['60.00'])));
  });

  it('uses a new key for a new logical operation after a business rejection', () => {
    flow.submit(draft);
    const rejected = controller.expectOne('/api/v1/payments');
    rejected.flush(errorBody('422', 'Insufficient account balance', 'exceeds'), {
      status: 422,
      statusText: 'Unprocessable',
    });
    TestBed.tick();
    expect(flow.operation.status()).toBe('rejected');
    controller.expectOne('/api/v1/customers/1/accounts').flush(successBody(accountsJson(1, ['10.00'])));

    flow.reset();
    flow.submit({ ...draft, request: { ...draft.request, amount: toMoney('5.00') } });
    const next = controller.expectOne('/api/v1/payments');

    expect(next.request.headers.get(IDEMPOTENCY_HEADER)).not.toBe(rejected.request.headers.get(IDEMPOTENCY_HEADER));
    next.flush(successBody(paymentJson()), { status: 201, statusText: 'Created' });
    TestBed.tick();
    controller.expectOne('/api/v1/customers/1/accounts').flush(successBody(accountsJson(1, ['5.00'])));
  });

  it('publishes exactly one success notification after a confirmed payment', () => {
    const notifications = TestBed.inject(NotificationService);

    flow.submit(draft);
    flow.submit(draft);

    expect(notifications.totalUnread()).toBe(0);

    controller.expectOne('/api/v1/payments').flush(successBody(paymentJson({ amount: '40.00' })), {
      status: 201,
      statusText: 'Created',
    });

    TestBed.tick();

    controller.expectOne('/api/v1/customers/1/accounts').flush(successBody(accountsJson(1, ['60.00'])));

    const result = notifications.getByCustomer('1');

    expect(result.length).toBe(1);
    expect(result[0].severity).toBe('success');
    expect(result[0].summary).toBe('Pago confirmado');
    expect(result[0].detail).toBe('Supermarket · USD 40,00');
    expect(notifications.getByCustomer('2')).toEqual([]);
  });

  it('publishes an uncertain warning and a success notification after retry', () => {
    const notifications = TestBed.inject(NotificationService);

    flow.submit(draft);

    const first = controller.expectOne('/api/v1/payments');

    first.flush(errorBody('500', 'Internal server error', 'unexpected'), { status: 500, statusText: 'Error' });

    TestBed.tick();

    expect(flow.operation.status()).toBe('uncertain');
    expect(notifications.totalUnread()).toBe(1);
    expect(notifications.getByCustomer('1')[0].severity).toBe('warn');
    expect(notifications.getByCustomer('1')[0].summary).toBe('Resultado incierto');

    flow.operation.retry();

    const retry = controller.expectOne('/api/v1/payments');

    expect(retry.request.headers.get(IDEMPOTENCY_HEADER)).toBe(first.request.headers.get(IDEMPOTENCY_HEADER));

    expect(retry.request.body).toBe(first.request.body);

    retry.flush(successBody(paymentJson({ amount: '40.00' })), { status: 201, statusText: 'Created' });

    TestBed.tick();

    controller.expectOne('/api/v1/customers/1/accounts').flush(successBody(accountsJson(1, ['60.00'])));

    expect(flow.operation.status()).toBe('succeeded');

    expect(notifications.getByCustomer('1').map((item) => item.severity)).toEqual(['success', 'warn']);
  });

  it('publishes an error notification after a business rejection', () => {
    const notifications = TestBed.inject(NotificationService);

    flow.submit(draft);

    controller
      .expectOne('/api/v1/payments')
      .flush(errorBody('422', 'Insufficient account balance', 'exceeds'), { status: 422, statusText: 'Unprocessable' });

    TestBed.tick();

    controller.expectOne('/api/v1/customers/1/accounts').flush(successBody(accountsJson(1, ['10.00'])));

    const result = notifications.getByCustomer('1');

    expect(flow.operation.status()).toBe('rejected');
    expect(result.length).toBe(1);
    expect(result[0].severity).toBe('error');
    expect(result[0].summary).toBe('Pago rechazado');
    expect(result[0].detail).toContain('Referencia:');
    expect(notifications.getByCustomer('2')).toEqual([]);
  });
});
