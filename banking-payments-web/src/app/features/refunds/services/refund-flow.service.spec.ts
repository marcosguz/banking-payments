import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  accountsJson,
  CUSTOMERS_JSON,
  errorBody,
  provideApiTesting,
  successBody,
} from '../../../../testing/api-testing';
import { IDEMPOTENCY_HEADER } from '../../../core/interceptors/idempotency.interceptor';
import { CustomerContextService } from '../../../core/services/customer-context.service';
import { NotificationService } from '../../../core/services/notification.service';
import { toMoney } from '../../../shared/utils/money.utils';
import { RefundFlowService } from './refund-flow.service';

const REFUND_URL = '/api/v1/payments/7/refunds';

const REFUND_JSON = '{"refundId":6,"paymentId":7,"amount":15.50,' + '"refundDate":"2026-11-27T07:48:47Z"}';

describe('RefundFlowService', () => {
  let controller: HttpTestingController;
  let flow: RefundFlowService;
  let notifications: NotificationService;

  beforeEach(() => {
    sessionStorage.clear();

    TestBed.configureTestingModule({
      providers: provideApiTesting(),
    });

    controller = TestBed.inject(HttpTestingController);

    TestBed.inject(CustomerContextService).initialize();

    controller.expectOne('/api/v1/customers').flush(successBody(CUSTOMERS_JSON));

    flow = TestBed.inject(RefundFlowService);
    notifications = TestBed.inject(NotificationService);

    TestBed.tick();
  });

  afterEach(() => {
    try {
      controller.verify();
    } finally {
      sessionStorage.clear();
      TestBed.resetTestingModule();
    }
  });

  it('publishes one success notification after a confirmed refund', () => {
    const request = {
      customerId: '1',
      amount: toMoney('15.50'),
    };

    flow.submit('7', request);
    flow.submit('7', request);

    expect(notifications.totalUnread()).toBe(0);

    controller.expectOne(REFUND_URL).flush(successBody(REFUND_JSON), {
      status: 201,
      statusText: 'Created',
    });

    TestBed.tick();

    controller.expectOne('/api/v1/customers/1/accounts').flush(successBody(accountsJson(1, ['90.00'])));

    const result = notifications.getByCustomer('1');

    expect(flow.operation.status()).toBe('succeeded');
    expect(result.length).toBe(1);
    expect(result[0].severity).toBe('success');
    expect(result[0].summary).toBe('Devolución confirmada');
    expect(result[0].detail).toBe('USD 15,50 acreditados en su cuenta.');

    expect(notifications.getByCustomer('2')).toEqual([]);
  });

  it('publishes a warning for an uncertain refund and preserves its idempotency key', () => {
    flow.submit('7', {
      customerId: '1',
      amount: toMoney('15.50'),
    });

    const first = controller.expectOne(REFUND_URL);

    first.flush(errorBody('503', 'Service unavailable', 'temporary'), {
      status: 503,
      statusText: 'Service Unavailable',
    });

    TestBed.tick();

    expect(flow.operation.status()).toBe('uncertain');
    expect(notifications.getByCustomer('1')[0].severity).toBe('warn');
    expect(notifications.getByCustomer('1')[0].summary).toBe('Resultado incierto');

    flow.operation.retry();

    const retry = controller.expectOne(REFUND_URL);

    expect(retry.request.headers.get(IDEMPOTENCY_HEADER)).toBe(first.request.headers.get(IDEMPOTENCY_HEADER));

    expect(retry.request.body).toBe(first.request.body);

    retry.flush(successBody(REFUND_JSON), {
      status: 201,
      statusText: 'Created',
    });

    TestBed.tick();

    controller.expectOne('/api/v1/customers/1/accounts').flush(successBody(accountsJson(1, ['90.00'])));

    expect(flow.operation.status()).toBe('succeeded');

    expect(notifications.getByCustomer('1').map((item) => item.severity)).toEqual(['success', 'warn']);
  });

  it('publishes an error notification after a rejected refund', () => {
    flow.submit('7', {
      customerId: '1',
      amount: toMoney('15.50'),
    });

    controller.expectOne(REFUND_URL).flush(errorBody('422', 'Refund exceeds remaining amount', 'exceeds'), {
      status: 422,
      statusText: 'Unprocessable',
    });

    TestBed.tick();

    const result = notifications.getByCustomer('1');

    expect(flow.operation.status()).toBe('rejected');
    expect(result.length).toBe(1);
    expect(result[0].severity).toBe('error');
    expect(result[0].summary).toBe('Devolución rechazada');
    expect(result[0].detail).toContain('Referencia:');
    expect(notifications.getByCustomer('2')).toEqual([]);
  });
});
