import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import {
  accountsJson,
  CUSTOMERS_JSON,
  paymentJson,
  provideApiTesting,
  successBody,
} from '../../../../../testing/api-testing';
import { clickButton, textOf } from '../../../../../testing/dom-testing';
import { PaymentDetail } from '../../../../core/models/banking.model';
import { CustomerContextService } from '../../../../core/services/customer-context.service';
import { parseApiJson } from '../../../../shared/utils/json-codec.utils';
import { RefundDialogComponent } from './refund-dialog.component';

function detail(refunded: string, refundable: string, status: string): PaymentDetail {
  const raw = paymentJson({
    amount: '100.00',
    refundedAmount: refunded,
    refundableAmount: refundable,
    status: `"${status}"`,
  }).replace(/}$/, ',"refunds":[]}');
  return parseApiJson(raw) as PaymentDetail;
}

describe('RefundDialogComponent', () => {
  let fixture: ComponentFixture<RefundDialogComponent>;
  let component: RefundDialogComponent;
  let controller: HttpTestingController;

  beforeEach(async () => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      imports: [RefundDialogComponent],
      providers: [...provideApiTesting(), provideRouter([])],
    });
    controller = TestBed.inject(HttpTestingController);
    TestBed.inject(CustomerContextService).initialize();
    controller.expectOne('/api/v1/customers').flush(successBody(CUSTOMERS_JSON));

    fixture = TestBed.createComponent(RefundDialogComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('payment', detail('40.00', '60.00', 'PARTIALLY_REFUNDED'));
    fixture.componentRef.setInput('accountNumber', '1000000011');
    fixture.componentRef.setInput('visible', true);
    await fixture.whenStable();
  });

  afterEach(() => {
    controller.verify();
    sessionStorage.clear();
  });

  it('autocompletes the whole refundable remainder for a total refund', () => {
    expect(component['form'].controls.amount.value).toBe('60.00');
    expect(component['form'].controls.amount.disabled).toBe(true);
  });

  it('blocks a partial refund above the remainder', async () => {
    component['form'].controls.mode.setValue('PARTIAL');
    await fixture.whenStable();
    component['form'].controls.amount.setValue('60.01');
    component['form'].controls.amount.markAsTouched();
    await fixture.whenStable();

    await clickButton(fixture, 'Continuar');

    expect(textOf(fixture)).toContain('El importe supera el remanente devolvible del pago.');
    controller.expectNone('/api/v1/payments/7/refunds');
  });

  it('confirms explicitly and sends the partial refund with an idempotency key', async () => {
    component['form'].controls.mode.setValue('PARTIAL');
    await fixture.whenStable();
    component['form'].controls.amount.setValue('15.5');
    await fixture.whenStable();
    await clickButton(fixture, 'Continuar');
    expect(textOf(fixture)).toContain('USD 44,50');
    controller.expectNone('/api/v1/payments/7/refunds');

    await clickButton(fixture, 'Confirmar devolución');
    const post = controller.expectOne('/api/v1/payments/7/refunds');
    expect(post.request.body).toBe('{"customerId":1,"amount":15.50}');
    expect(post.request.headers.get('X-Idempotency-Key')).toMatch(/^[0-9a-f-]{36}$/);
    post.flush(
      successBody('{"refundId":3,"paymentId":7,"amount":15.50,"refundDate":"2026-11-26T23:50:00Z"}', 'trace-r'),
      {
        status: 201,
        statusText: 'Created',
      },
    );
    await fixture.whenStable();
    controller.expectOne('/api/v1/customers/1/accounts').flush(successBody(accountsJson(1, ['115.50'])));
    await fixture.whenStable();

    expect(textOf(fixture)).toContain('Devolución registrada');
    expect(textOf(fixture)).toContain('trace-r');
    expect(textOf(fixture)).toContain('•••• 0011');
  });
});
