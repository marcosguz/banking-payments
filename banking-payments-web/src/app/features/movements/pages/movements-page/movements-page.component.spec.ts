import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import {
  accountsJson,
  CUSTOMERS_JSON,
  pageJson,
  provideApiTesting,
  successBody,
} from '../../../../../testing/api-testing';
import { textOf } from '../../../../../testing/dom-testing';
import { CustomerContextService } from '../../../../core/services/customer-context.service';
import { MovementsPageComponent } from './movements-page.component';

const MOVEMENTS =
  '[{"movementId":2,"accountId":11,"paymentId":7,"refundId":3,"type":"REFUND","amount":30.00,' +
  '"previousBalance":120.00,"currentBalance":150.00,"currency":"USD","movementDate":"2026-11-26T23:40:00Z"},' +
  '{"movementId":1,"accountId":11,"paymentId":7,"refundId":null,"type":"PAYMENT","amount":80.00,' +
  '"previousBalance":200.00,"currentBalance":120.00,"currency":"USD","movementDate":"2026-11-26T23:30:00Z"}]';

describe('MovementsPageComponent', () => {
  let fixture: ComponentFixture<MovementsPageComponent>;
  let component: MovementsPageComponent;
  let controller: HttpTestingController;

  beforeEach(async () => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      imports: [MovementsPageComponent],
      providers: [...provideApiTesting(), provideRouter([])],
    });
    controller = TestBed.inject(HttpTestingController);
    TestBed.inject(CustomerContextService).initialize();
    controller.expectOne('/api/v1/customers').flush(successBody(CUSTOMERS_JSON));
    fixture = TestBed.createComponent(MovementsPageComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
    controller.expectOne('/api/v1/customers/1/accounts').flush(successBody(accountsJson(1, ['150.00'])));
    await fixture.whenStable();
  });

  afterEach(() => {
    controller.verify();
    sessionStorage.clear();
  });

  it('requires an account before querying movements', () => {
    expect(textOf(fixture)).toContain('Seleccione una cuenta');
    controller.expectNone((request) => request.url.endsWith('/movements'));
  });

  it('shows the fresh balance and movements with presentation signs', async () => {
    component['onAccountChange']('11');

    controller
      .expectOne('/api/v1/customers/1/accounts/11')
      .flush(
        successBody('{"accountId":11,"customerId":1,"accountNumber":"1000000011","balance":150.00,"currency":"USD"}'),
      );
    const movements = controller.expectOne((request) => request.url === '/api/v1/customers/1/accounts/11/movements');
    expect(movements.request.params.get('page')).toBe('0');
    movements.flush(successBody(pageJson(MOVEMENTS, 0, 20, 2)));
    await fixture.whenStable();

    const text = textOf(fixture);
    expect(text).toContain('Saldo confirmado de la cuenta •••• 0011: USD 150,00');
    expect(text).toContain('+ USD 30,00');
    expect(text).toContain('- USD 80,00');
    expect(text).toContain('Devolución (crédito)');
    expect(text).toContain('Pago (débito)');
    expect(text).toContain('Devolución 3');
  });
});
