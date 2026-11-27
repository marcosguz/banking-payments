import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import {
  accountsJson,
  CUSTOMERS_JSON,
  errorBody,
  MERCHANTS_JSON,
  paymentJson,
  provideApiTesting,
  successBody,
} from '../../../../../testing/api-testing';
import { clickButton, findButton, textOf } from '../../../../../testing/dom-testing';
import { CustomerContextService } from '../../../../core/services/customer-context.service';
import { OperationType } from '../../../../core/models/operation-type.enum';
import { IdempotencyService } from '../../../../core/services/idempotency.service';
import { PaymentNewPageComponent } from './payment-new-page.component';

describe('PaymentNewPageComponent', () => {
  let fixture: ComponentFixture<PaymentNewPageComponent>;
  let component: PaymentNewPageComponent;
  let controller: HttpTestingController;

  beforeEach(async () => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      imports: [PaymentNewPageComponent],
      providers: [...provideApiTesting(), provideRouter([])],
    });
    controller = TestBed.inject(HttpTestingController);
    TestBed.inject(CustomerContextService).initialize();
    controller.expectOne('/api/v1/customers').flush(successBody(CUSTOMERS_JSON));

    fixture = TestBed.createComponent(PaymentNewPageComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
    controller.expectOne('/api/v1/merchants').flush(successBody(MERCHANTS_JSON));
    controller.expectOne('/api/v1/customers/1/accounts').flush(successBody(accountsJson(1, ['100.00'])));
    await fixture.whenStable();
  });

  afterEach(() => {
    controller.verify();
    sessionStorage.clear();
  });

  async function fillForm(amount: string): Promise<void> {
    component['form'].setValue({ accountId: '11', merchantId: '2', amount });
    component['form'].markAllAsTouched();
    await fixture.whenStable();
  }

  it('shows the confirmation step without sending anything until the user confirms', async () => {
    // Arrange
    await fillForm('40.50');

    // Act
    await clickButton(fixture, 'Continuar');

    // Assert
    expect(textOf(fixture)).toContain('Confirme el pago');
    expect(textOf(fixture)).toContain('USD 40,50');
    expect(textOf(fixture)).toContain('USD 59,50');
    controller.expectNone('/api/v1/payments');
  });

  it('shows the estimate while typing and never as confirmed balance', async () => {
    await fillForm('30');

    expect(textOf(fixture)).toContain('Saldo estimado después del pago: USD 70,00 (estimación, no confirmado)');
  });

  it('rejects an amount above the known available balance', async () => {
    await fillForm('100.01');

    await clickButton(fixture, 'Continuar');

    expect(textOf(fixture)).toContain('El importe supera el saldo disponible de la cuenta.');
    expect(textOf(fixture)).not.toContain('Confirme el pago');
  });

  it('rejects an amount with more than two decimals without rounding it', async () => {
    await fillForm('10.005');

    await clickButton(fixture, 'Continuar');

    expect(textOf(fixture)).toContain('como máximo dos decimales');
    expect(component['form'].controls.amount.value).toBe('10.005');
  });

  it('allows paying the exact balance and shows the receipt after HTTP 201', async () => {
    await fillForm('100');
    await clickButton(fixture, 'Continuar');

    await clickButton(fixture, 'Confirmar pago');
    const post = controller.expectOne('/api/v1/payments');
    expect(post.request.body).toBe('{"customerId":1,"accountId":11,"merchantId":2,"amount":100.00}');
    post.flush(
      successBody(paymentJson({ accountId: '11', amount: '100.00', refundableAmount: '100.00' }), 'trace-201'),
      {
        status: 201,
        statusText: 'Created',
      },
    );
    await fixture.whenStable();
    controller.expectOne('/api/v1/customers/1/accounts').flush(successBody(accountsJson(1, ['0.00'])));
    await fixture.whenStable();

    expect(textOf(fixture)).toContain('Pago realizado');
    expect(textOf(fixture)).toContain('trace-201');
    expect(textOf(fixture)).toContain('Saldo confirmado de la cuenta');
    expect(textOf(fixture)).toContain('USD 0,00');
  });

  it('blocks double submission while the payment is in flight', async () => {
    await fillForm('10.00');
    await clickButton(fixture, 'Continuar');

    findButton(fixture, 'Confirmar pago')?.click();
    findButton(fixture, 'Confirmar pago')?.click();
    await fixture.whenStable();

    const posts = controller.match('/api/v1/payments');
    expect(posts.length).toBe(1);
    expect(findButton(fixture, 'Confirmar pago')?.disabled).toBe(true);
    posts[0].flush(successBody(paymentJson()), { status: 201, statusText: 'Created' });
    await fixture.whenStable();
    controller.expectOne('/api/v1/customers/1/accounts').flush(successBody(accountsJson(1, ['90.00'])));
  });

  it('keeps the original request after an uncertain outcome and retries it manually', async () => {
    await fillForm('25.00');
    await clickButton(fixture, 'Continuar');
    await clickButton(fixture, 'Confirmar pago');
    const first = controller.expectOne('/api/v1/payments');
    first.flush('', { status: 500, statusText: 'Error' });
    await fixture.whenStable();

    expect(textOf(fixture)).toContain('Resultado incierto');
    expect(findButton(fixture, 'Editar')).toBeNull();

    await clickButton(fixture, 'Reintentar con la misma solicitud');
    const retried = controller.expectOne('/api/v1/payments');

    expect(retried.request.body).toBe(first.request.body);
    expect(retried.request.headers.get('X-Idempotency-Key')).toBe(first.request.headers.get('X-Idempotency-Key'));
    retried.flush(successBody(paymentJson()), { status: 201, statusText: 'Created' });
    await fixture.whenStable();
    controller.expectOne('/api/v1/customers/1/accounts').flush(successBody(accountsJson(1, ['75.00'])));
  });

  it('shows a contextual message for a business rejection and allows correcting the data', async () => {
    await fillForm('50.00');
    await clickButton(fixture, 'Continuar');
    await clickButton(fixture, 'Confirmar pago');

    controller
      .expectOne('/api/v1/payments')
      .flush(errorBody('422', 'Insufficient account balance', 'exceeds'), { status: 422, statusText: 'Unprocessable' });
    await fixture.whenStable();
    controller.expectOne('/api/v1/customers/1/accounts').flush(successBody(accountsJson(1, ['20.00'])));
    await fixture.whenStable();

    expect(textOf(fixture)).toContain('Saldo insuficiente');
    await clickButton(fixture, 'Corregir datos');
    expect(component['form'].controls.amount.value).toBe('50.00');
  });

  it('blocks payment confirmation while a refund is pending', async () => {
    const idempotency = TestBed.inject(IdempotencyService);

    idempotency.begin(OperationType.Refund, '1', '/payments/7/refunds', '{"customerId":1,"amount":15.00}');

    await fillForm('25.00');

    expect(textOf(fixture)).toContain('Operación financiera pendiente');
    expect(findButton(fixture, 'Continuar')?.disabled).toBe(true);

    await clickButton(fixture, 'Continuar');

    expect(textOf(fixture)).not.toContain('Confirme el pago');
    controller.expectNone('/api/v1/payments');
  });

  it('blocks an already prepared payment when another operation becomes pending', async () => {
    await fillForm('25.00');
    await clickButton(fixture, 'Continuar');

    expect(textOf(fixture)).toContain('Confirme el pago');

    const idempotency = TestBed.inject(IdempotencyService);

    idempotency.begin(OperationType.Refund, '1', '/payments/7/refunds', '{"customerId":1,"amount":15.00}');

    await fixture.whenStable();

    expect(findButton(fixture, 'Confirmar pago')?.disabled).toBe(true);
    expect(textOf(fixture)).toContain('Operación financiera pendiente');

    await clickButton(fixture, 'Confirmar pago');

    controller.expectNone('/api/v1/payments');
  });

  it('reenables payment creation when the pending operation is resolved', async () => {
    const idempotency = TestBed.inject(IdempotencyService);

    const pending = idempotency.begin(
      OperationType.Refund,
      '1',
      '/payments/7/refunds',
      '{"customerId":1,"amount":15.00}',
    );

    await fillForm('25.00');

    expect(findButton(fixture, 'Continuar')?.disabled).toBe(true);

    idempotency.release(pending.key);
    await fixture.whenStable();

    expect(findButton(fixture, 'Continuar')?.disabled).toBe(false);
    expect(textOf(fixture)).not.toContain('Operación financiera pendiente');

    await clickButton(fixture, 'Continuar');

    expect(textOf(fixture)).toContain('Confirme el pago');
    controller.expectNone('/api/v1/payments');
  });
});
