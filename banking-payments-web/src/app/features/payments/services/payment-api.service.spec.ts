import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { pageJson, paymentJson, provideApiTesting, successBody } from '../../../../testing/api-testing';
import { IDEMPOTENCY_HEADER } from '../../../core/interceptors/idempotency.interceptor';
import { Page } from '../../../core/models/api-envelope.model';
import { Payment, PaymentDetail } from '../../../core/models/banking.model';
import { OperationType } from '../../../core/models/operation-type.enum';
import { PaymentStatus } from '../../../core/models/payment-status.enum';
import { IdempotencyService } from '../../../core/services/idempotency.service';
import { toMoney } from '../../../shared/utils/money.utils';
import { PaymentApiService } from './payment-api.service';

describe('PaymentApiService', () => {
  let service: PaymentApiService;
  let controller: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: provideApiTesting() });
    service = TestBed.inject(PaymentApiService);
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => controller.verify());

  it('serializes the payment request with exact JSON numbers', () => {
    const body = service.serializePaymentRequest({
      customerId: '1',
      accountId: '9223372036854775807',
      merchantId: '2',
      amount: toMoney('99999999999999999.99'),
    });

    expect(body).toBe('{"customerId":1,"accountId":9223372036854775807,"merchantId":2,"amount":99999999999999999.99}');
  });

  it('POST /payments sends the stored body and the operation key', () => {
    const body = service.serializePaymentRequest({
      customerId: '1',
      accountId: '11',
      merchantId: '2',
      amount: toMoney('150'),
    });
    const operation = TestBed.inject(IdempotencyService).begin(OperationType.Payment, '1', '/payments', body);
    let created: Payment | undefined;

    service.createPayment(operation).subscribe((response) => (created = response.data));
    const request = controller.expectOne('/api/v1/payments');
    request.flush(successBody(paymentJson()), { status: 201, statusText: 'Created' });

    expect(request.request.method).toBe('POST');
    expect(request.request.body).toBe('{"customerId":1,"accountId":11,"merchantId":2,"amount":150.00}');
    expect(request.request.headers.get('Content-Type')).toBe('application/json');
    expect(request.request.headers.get(IDEMPOTENCY_HEADER)).toBe(operation.key);
    expect(created?.status).toBe(PaymentStatus.Completed);
    expect(created?.amount.toFixed(2)).toBe('150.00');
  });

  it('GET /customers/{customerId}/payments sends page, size and the optional account filter', () => {
    let page: Page<Payment> | undefined;

    service.getPayments('1', { page: 2, size: 50 }, '11').subscribe((result) => (page = result));
    const filtered = controller.expectOne(
      (request) => request.url === '/api/v1/customers/1/payments' && request.params.get('accountId') === '11',
    );
    expect(filtered.request.params.get('page')).toBe('2');
    expect(filtered.request.params.get('size')).toBe('50');
    filtered.flush(successBody(pageJson(`[${paymentJson()}]`, 2, 50, 101)));

    service.getPayments('1', { page: 0, size: 20 }, null).subscribe();
    const all = controller.expectOne((request) => request.url === '/api/v1/customers/1/payments');
    expect(all.request.params.has('accountId')).toBe(false);
    all.flush(successBody(pageJson('[]', 0, 20, 0)));

    expect(page?.totalElements).toBe(101);
    expect(page?.content[0].paymentId).toBe('7');
  });

  it('GET /payments/{paymentId} requires the customerId query parameter', () => {
    let detail: PaymentDetail | undefined;
    const raw = paymentJson({
      refundedAmount: '50.00',
      refundableAmount: '100.00',
      status: '"PARTIALLY_REFUNDED"',
    }).replace(/}$/, ',"refunds":[{"refundId":3,"paymentId":7,"amount":50.00,"refundDate":"2026-11-26T23:40:00Z"}]}');

    service.getPaymentDetail('7', '1').subscribe((result) => (detail = result));
    const request = controller.expectOne((candidate) => candidate.url === '/api/v1/payments/7');
    expect(request.request.params.get('customerId')).toBe('1');
    request.flush(successBody(raw));

    expect(detail?.refundableAmount.toFixed(2)).toBe('100.00');
    expect(detail?.refunds[0].refundId).toBe('3');
  });
});
