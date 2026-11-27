import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { CUSTOMERS_JSON, provideApiTesting, successBody } from '../testing/api-testing';
import { routes } from './app.routes';
import { CustomerContextService } from './core/services/customer-context.service';

describe('app routes', () => {
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [...provideApiTesting(), provideRouter(routes, withComponentInputBinding())],
    });
    TestBed.inject(CustomerContextService).initialize();
    TestBed.inject(HttpTestingController).expectOne('/api/v1/customers').flush(successBody(CUSTOMERS_JSON));
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => sessionStorage.clear());

  function renderedText(): string {
    return (harness.routeNativeElement?.textContent ?? '').replace(/\s+/g, ' ');
  }

  it('redirects the root path to the dashboard', async () => {
    await harness.navigateByUrl('/');

    expect(TestBed.inject(Router).url).toBe('/dashboard');
    expect(renderedText()).toContain('Resumen financiero');
  });

  it('resolves the static /payments/new route before the parameterized detail', async () => {
    await harness.navigateByUrl('/payments/new');

    expect(renderedText()).toContain('Realizar pago');
    expect(renderedText()).toContain('1. Datos del pago');
    expect(renderedText()).not.toContain('Detalle del pago');
  });

  it('routes a payment identifier to the detail page', async () => {
    await harness.navigateByUrl('/payments/42');

    expect(renderedText()).toContain('Detalle del pago');
  });

  it('shows the not found page for unknown routes', async () => {
    await harness.navigateByUrl('/does-not-exist');

    expect(renderedText()).toContain('Página no encontrada');
    expect(renderedText()).toContain('Ir al Dashboard');
  });
});
