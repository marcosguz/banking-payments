import { HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import {
  accountsJson,
  CUSTOMERS_JSON,
  errorBody,
  paymentJson,
  provideApiTesting,
  successBody,
} from '../../../../../testing/api-testing';
import { findButton, textOf } from '../../../../../testing/dom-testing';
import { CustomerContextService } from '../../../../core/services/customer-context.service';
import { PaymentDetailPageComponent } from './payment-detail-page.component';

function detailJson(refunded: string, refundable: string, status: string, refunds = '[]'): string {
  return paymentJson({
    amount: '100.00',
    refundedAmount: refunded,
    refundableAmount: refundable,
    status: `"${status}"`,
  }).replace(/}$/, `,"refunds":${refunds}}`);
}

describe('PaymentDetailPageComponent', () => {
  let fixture: ComponentFixture<PaymentDetailPageComponent>;
  let controller: HttpTestingController;

  async function render(paymentId: string): Promise<TestRequest> {
    fixture = TestBed.createComponent(PaymentDetailPageComponent);
    fixture.componentRef.setInput('paymentId', paymentId);
    await fixture.whenStable();
    controller.expectOne('/api/v1/customers/1/accounts').flush(successBody(accountsJson(1, ['100.00'])));
    return controller.expectOne((request) => request.url === `/api/v1/payments/${paymentId}`);
  }

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      imports: [PaymentDetailPageComponent],
      providers: [...provideApiTesting(), provideRouter([])],
    });
    controller = TestBed.inject(HttpTestingController);
    TestBed.inject(CustomerContextService).initialize();
    controller.expectOne('/api/v1/customers').flush(successBody(CUSTOMERS_JSON));
  });

  afterEach(() => {
    controller.verify();
    sessionStorage.clear();
  });

  it('reads the detail with the active customer and shows backend amounts and refunds', async () => {
    const request = await render('7');
    expect(request.request.params.get('customerId')).toBe('1');

    request.flush(
      successBody(
        detailJson(
          '40.00',
          '60.00',
          'PARTIALLY_REFUNDED',
          '[{"refundId":3,"paymentId":7,"amount":40.00,"refundDate":"2026-11-26T23:40:00Z"}]',
        ),
      ),
    );
    await fixture.whenStable();

    const text = textOf(fixture);
    expect(text).toContain('Parcialmente devuelto');
    expect(text).toContain('USD 40,00');
    expect(text).toContain('USD 60,00');
    expect((fixture.nativeElement as HTMLElement).querySelectorAll('[data-testid="refund-row"]').length).toBe(1);
    expect(findButton(fixture, 'Registrar devolución')).not.toBeNull();
  });

  it('hides the refund action when the payment is fully refunded', async () => {
    (await render('7')).flush(successBody(detailJson('100.00', '0.00', 'REFUNDED')));
    await fixture.whenStable();

    expect(textOf(fixture)).toContain('Devuelto completamente');
    expect(findButton(fixture, 'Registrar devolución')).toBeNull();
  });

  it('shows a controlled message for a payment of another customer', async () => {
    (await render('99')).flush(errorBody('404', 'Payment not found', 'missing'), {
      status: 404,
      statusText: 'Not Found',
    });
    await fixture.whenStable();

    expect(textOf(fixture)).toContain('Pago no disponible');
    expect(textOf(fixture)).toContain('El pago no está disponible para el cliente seleccionado.');
  });
});
