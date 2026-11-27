import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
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
import { DashboardPageComponent } from './dashboard-page.component';

const MOVEMENTS_URL = '/api/v1/customers/1/accounts/11/movements';

const MOVEMENTS_JSON =
  '[{"movementId":2,"accountId":11,"paymentId":7,"refundId":3,' +
  '"type":"REFUND","amount":30.00,"previousBalance":120.00,' +
  '"currentBalance":150.00,"currency":"USD",' +
  '"movementDate":"2026-11-26T23:40:00Z"},' +
  '{"movementId":1,"accountId":11,"paymentId":7,"refundId":null,' +
  '"type":"PAYMENT","amount":80.00,"previousBalance":200.00,' +
  '"currentBalance":120.00,"currency":"USD",' +
  '"movementDate":"2026-11-26T23:30:00Z"}]';

describe('DashboardPageComponent', () => {
  let controller: HttpTestingController;

  beforeEach(() => {
    sessionStorage.clear();

    TestBed.configureTestingModule({
      imports: [DashboardPageComponent],
      providers: [...provideApiTesting(), provideRouter([])],
    });

    controller = TestBed.inject(HttpTestingController);

    TestBed.inject(CustomerContextService).initialize();

    controller.expectOne('/api/v1/customers').flush(successBody(CUSTOMERS_JSON));
  });

  afterEach(() => {
    try {
      controller.verify();
    } finally {
      sessionStorage.clear();
      TestBed.resetTestingModule();
    }
  });

  function flushMovements(content = '[]', totalElements = 0): void {
    const request = controller.expectOne((item) => item.url === MOVEMENTS_URL);

    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('page')).toBe('0');
    expect(request.request.params.get('size')).toBe('20');

    request.flush(successBody(pageJson(content, 0, 20, totalElements)));
  }

  it('shows the exact consolidated balance and masked account cards without an account count card', async () => {
    const fixture = TestBed.createComponent(DashboardPageComponent);
    await fixture.whenStable();

    controller
      .expectOne('/api/v1/customers/1/accounts')
      .flush(successBody(accountsJson(1, ['5000.00', '1500.10', '0.20'])));

    await fixture.whenStable();

    flushMovements();

    await fixture.whenStable();

    const text = textOf(fixture);

    expect(text).toContain('Saldo total disponible');
    expect(text).toContain('USD 6.500,30');
    expect(text).toContain('•••• 0011');
    expect(text).not.toContain('1000000011');
    expect(text).not.toMatch(/cantidad de cuentas/i);

    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelectorAll('[data-testid="account-card"]').length).toBe(3);
  });

  it('shows an empty state when the customer has no accounts', async () => {
    const fixture = TestBed.createComponent(DashboardPageComponent);
    await fixture.whenStable();

    controller.expectOne('/api/v1/customers/1/accounts').flush(successBody('[]'));

    await fixture.whenStable();

    expect(textOf(fixture)).toContain('El cliente no tiene cuentas');

    controller.expectNone((request) => request.url.endsWith('/movements'));
  });

  it('shows a read error with a retry action', async () => {
    const fixture = TestBed.createComponent(DashboardPageComponent);
    await fixture.whenStable();

    controller.expectOne('/api/v1/customers/1/accounts').flush('', {
      status: 0,
      statusText: 'Unknown',
    });

    await fixture.whenStable();

    const text = textOf(fixture);

    expect(text).toContain('No se pudieron actualizar los saldos');
    expect(text).toContain('Reintentar');

    controller.expectNone((request) => request.url.endsWith('/movements'));
  });

  it('shows the current balance without plotting artificial movements', async () => {
    const fixture = TestBed.createComponent(DashboardPageComponent);
    await fixture.whenStable();

    controller.expectOne('/api/v1/customers/1/accounts').flush(successBody(accountsJson(1, ['2500.00'])));

    await fixture.whenStable();

    flushMovements();

    await fixture.whenStable();

    const text = textOf(fixture);
    const element = fixture.nativeElement as HTMLElement;

    expect(text).toContain('Sin movimientos registrados');
    expect(text).toContain('USD 2.500,00');
    expect(element.querySelector('bp-balance-chart svg')).toBeNull();
  });

  it('shows the exact debit, refund and net impact from recent movements', async () => {
    const fixture = TestBed.createComponent(DashboardPageComponent);
    await fixture.whenStable();

    controller.expectOne('/api/v1/customers/1/accounts').flush(successBody(accountsJson(1, ['150.00'])));

    await fixture.whenStable();

    flushMovements(MOVEMENTS_JSON, 2);

    await fixture.whenStable();

    const element = fixture.nativeElement as HTMLElement;
    const text = textOf(fixture);

    expect(text).toContain('Evolución del saldo');
    expect(text).toContain('Últimos 2 movimientos');

    const metrics = element.querySelectorAll('.balance-chart__metric strong');

    expect(metrics.length).toBe(3);
    expect(metrics[0].textContent?.trim()).toBe('USD 80,00');
    expect(metrics[1].textContent?.trim()).toBe('USD 30,00');
    expect(metrics[2].textContent?.trim()).toBe('-USD 50,00');

    expect(element.querySelectorAll('.balance-chart__point').length).toBe(3);

    expect(element.querySelectorAll('.dashboard__movement').length).toBe(2);
  });

  it('does not display fabricated movement totals when the movement request fails', async () => {
    const fixture = TestBed.createComponent(DashboardPageComponent);
    await fixture.whenStable();

    controller.expectOne('/api/v1/customers/1/accounts').flush(successBody(accountsJson(1, ['150.00'])));

    await fixture.whenStable();

    controller
      .expectOne((request) => request.url === MOVEMENTS_URL)
      .flush('', {
        status: 503,
        statusText: 'Service Unavailable',
      });

    await fixture.whenStable();

    const text = textOf(fixture);
    const element = fixture.nativeElement as HTMLElement;

    expect(text).toContain('No se pudieron actualizar los movimientos');

    expect(text).toContain('Información no disponible');
    expect(text).toContain('USD 150,00');

    expect(element.querySelector('bp-balance-chart')).toBeNull();
  });
});
