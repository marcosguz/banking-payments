import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { pageJson, provideApiTesting, successBody } from '../../../../testing/api-testing';
import { Page } from '../../../core/models/api-envelope.model';
import { Movement } from '../../../core/models/banking.model';
import { MovementType } from '../../../core/models/movement-type.enum';
import { MovementApiService } from './movement-api.service';

describe('MovementApiService', () => {
  it('GET /customers/{customerId}/accounts/{accountId}/movements sends page and size', () => {
    TestBed.configureTestingModule({ providers: provideApiTesting() });
    const controller = TestBed.inject(HttpTestingController);
    let page: Page<Movement> | undefined;
    const movement =
      '{"movementId":9,"accountId":11,"paymentId":7,"refundId":null,"type":"PAYMENT","amount":80.00,' +
      '"previousBalance":200.00,"currentBalance":120.00,"currency":"USD","movementDate":"2026-11-26T23:30:00Z"}';

    TestBed.inject(MovementApiService)
      .getMovements('1', '11', { page: 1, size: 10 })
      .subscribe((result) => (page = result));
    const request = controller.expectOne((candidate) => candidate.url === '/api/v1/customers/1/accounts/11/movements');
    request.flush(successBody(pageJson(`[${movement}]`, 1, 10, 11)));

    expect(request.request.params.get('page')).toBe('1');
    expect(request.request.params.get('size')).toBe('10');
    expect(page?.content[0].type).toBe(MovementType.Payment);
    expect(page?.content[0].refundId).toBeNull();
    expect(page?.content[0].currentBalance.toFixed(2)).toBe('120.00');
    controller.verify();
  });
});
