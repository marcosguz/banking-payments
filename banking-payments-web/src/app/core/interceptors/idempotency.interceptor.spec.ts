import { HttpClient, HttpContext } from '@angular/common/http';
import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideApiTesting } from '../../../testing/api-testing';
import { IDEMPOTENCY_HEADER, IDEMPOTENCY_KEY, isFinancialPostPath } from './idempotency.interceptor';

describe('idempotencyInterceptor', () => {
  let http: HttpClient;
  let controller: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: provideApiTesting() });
    http = TestBed.inject(HttpClient);
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => controller.verify());

  it('adds the operation key to financial POST requests', () => {
    const context = new HttpContext().set(IDEMPOTENCY_KEY, 'key-1');

    http.post('/api/v1/payments/7/refunds', '{}', { context }).subscribe();

    expect(controller.expectOne('/api/v1/payments/7/refunds').request.headers.get(IDEMPOTENCY_HEADER)).toBe('key-1');
  });

  it('does not add the header to reads or to requests without a key', () => {
    const context = new HttpContext().set(IDEMPOTENCY_KEY, 'key-1');

    http.get('/api/v1/payments/7', { context }).subscribe();
    http.post('/api/v1/payments', '{}').subscribe();

    expect(controller.expectOne('/api/v1/payments/7').request.headers.has(IDEMPOTENCY_HEADER)).toBe(false);
    expect(controller.expectOne('/api/v1/payments').request.headers.has(IDEMPOTENCY_HEADER)).toBe(false);
  });

  it('recognizes only the payment and refund creation paths', () => {
    expect(isFinancialPostPath('/api/v1/payments', '/api/v1')).toBe(true);
    expect(isFinancialPostPath('/api/v1/payments/12/refunds', '/api/v1')).toBe(true);
    expect(isFinancialPostPath('/api/v1/customers', '/api/v1')).toBe(false);
    expect(isFinancialPostPath('/api/v1/payments/abc/refunds', '/api/v1')).toBe(false);
  });
});
