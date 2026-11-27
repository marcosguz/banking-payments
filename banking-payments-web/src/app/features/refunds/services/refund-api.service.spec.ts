import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideApiTesting, successBody } from '../../../../testing/api-testing';
import { IDEMPOTENCY_HEADER } from '../../../core/interceptors/idempotency.interceptor';
import { Refund } from '../../../core/models/banking.model';
import { OperationType } from '../../../core/models/operation-type.enum';
import { IdempotencyService } from '../../../core/services/idempotency.service';
import { toMoney } from '../../../shared/utils/money.utils';
import { RefundApiService, refundsPath } from './refund-api.service';

describe('RefundApiService', () => {
  it('POST /payments/{paymentId}/refunds sends the exact body and the operation key', () => {
    TestBed.configureTestingModule({ providers: provideApiTesting() });
    const controller = TestBed.inject(HttpTestingController);
    const service = TestBed.inject(RefundApiService);
    const body = service.serializeRefundRequest({ customerId: '1', amount: toMoney('50.5') });
    const operation = TestBed.inject(IdempotencyService).begin(OperationType.Refund, '1', refundsPath('7'), body);
    let refund: Refund | undefined;

    service.createRefund(operation).subscribe((response) => (refund = response.data));
    const request = controller.expectOne('/api/v1/payments/7/refunds');
    request.flush(successBody('{"refundId":4,"paymentId":7,"amount":50.50,"refundDate":"2026-11-26T23:45:00Z"}'), {
      status: 201,
      statusText: 'Created',
    });

    expect(request.request.method).toBe('POST');
    expect(request.request.body).toBe('{"customerId":1,"amount":50.50}');
    expect(request.request.headers.get(IDEMPOTENCY_HEADER)).toBe(operation.key);
    expect(refund?.amount.toFixed(2)).toBe('50.50');
    controller.verify();
  });
});
