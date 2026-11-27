import { HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import {
  accountsJson,
  CUSTOMERS_JSON,
  pageJson,
  paymentJson,
  provideApiTesting,
  successBody,
} from '../../../../../testing/api-testing';
import { textOf } from '../../../../../testing/dom-testing';
import { CustomerContextService } from '../../../../core/services/customer-context.service';
import { PaymentsHistoryPageComponent } from './payments-history-page.component';

describe('PaymentsHistoryPageComponent', () => {
  let fixture: ComponentFixture<PaymentsHistoryPageComponent>;
  let component: PaymentsHistoryPageComponent;
  let controller: HttpTestingController;

  function expectPayments(): TestRequest {
    return controller.expectOne((request) => request.url === '/api/v1/customers/1/payments');
  }

  beforeEach(async () => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      imports: [PaymentsHistoryPageComponent],
      providers: [...provideApiTesting(), provideRouter([])],
    });
    controller = TestBed.inject(HttpTestingController);
    TestBed.inject(CustomerContextService).initialize();
    controller.expectOne('/api/v1/customers').flush(successBody(CUSTOMERS_JSON));
    fixture = TestBed.createComponent(PaymentsHistoryPageComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
    controller.expectOne('/api/v1/customers/1/accounts').flush(successBody(accountsJson(1, ['100.00', '50.00'])));
  });

  afterEach(() => {
    controller.verify();
    sessionStorage.clear();
  });

  it('requests the first page with the default size and shows the server total', async () => {
    const request = expectPayments();
    expect(request.request.params.get('page')).toBe('0');
    expect(request.request.params.get('size')).toBe('20');
    expect(request.request.params.has('accountId')).toBe(false);

    request.flush(successBody(pageJson(`[${paymentJson()}]`, 0, 20, 41)));
    await fixture.whenStable();

    expect(textOf(fixture)).toContain('Supermarket');
    expect(textOf(fixture)).toContain('Completado');
    expect(textOf(fixture)).toContain('de 41 pagos');
  });

  it('translates PrimeNG page events into page and size', async () => {
    expectPayments().flush(successBody(pageJson('[]', 0, 20, 100)));

    component['onLazyLoad']({ first: 40, rows: 20 });
    const second = expectPayments();
    expect(second.request.params.get('page')).toBe('2');
    second.flush(successBody(pageJson('[]', 2, 20, 100)));

    component['onLazyLoad']({ first: 40, rows: 50 });
    const resized = expectPayments();
    expect(resized.request.params.get('page')).toBe('0');
    expect(resized.request.params.get('size')).toBe('50');
    resized.flush(successBody(pageJson('[]', 0, 50, 100)));
  });

  it('resets to the first page when the account filter changes', () => {
    expectPayments().flush(successBody(pageJson('[]', 0, 20, 100)));
    component['onLazyLoad']({ first: 20, rows: 20 });
    expectPayments().flush(successBody(pageJson('[]', 1, 20, 100)));

    component['onFilterChange']('12');
    const filtered = expectPayments();

    expect(filtered.request.params.get('accountId')).toBe('12');
    expect(filtered.request.params.get('page')).toBe('0');
    filtered.flush(successBody(pageJson('[]', 0, 20, 0)));
  });

  it('moves to the last valid page when the requested page no longer exists', () => {
    expectPayments().flush(successBody(pageJson('[]', 0, 20, 100)));
    component['onLazyLoad']({ first: 80, rows: 20 });

    expectPayments().flush(successBody(pageJson('[]', 4, 20, 30)));
    const corrected = expectPayments();

    expect(corrected.request.params.get('page')).toBe('1');
    corrected.flush(successBody(pageJson(`[${paymentJson()}]`, 1, 20, 30)));
  });

  it('shows the empty state message and offers a retry after an error', async () => {
    expectPayments().flush('', { status: 503, statusText: 'Unavailable' });
    await fixture.whenStable();

    expect(textOf(fixture)).toContain('No se pudo cargar el historial');
    component['load']();
    expectPayments().flush(successBody(pageJson('[]', 0, 20, 0)));
    await fixture.whenStable();
    expect(textOf(fixture)).toContain('No hay pagos registrados');
  });
});
