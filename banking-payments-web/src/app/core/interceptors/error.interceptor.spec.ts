import { HttpClient } from '@angular/common/http';
import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { errorBody, provideApiTesting } from '../../../testing/api-testing';
import { APP_CONFIG, DEFAULT_APP_CONFIG } from '../config/app-config';
import { ApiError } from '../models/api-error.model';

describe('errorInterceptor', () => {
  let http: HttpClient;
  let controller: HttpTestingController;

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      providers: [
        ...provideApiTesting(),
        { provide: APP_CONFIG, useValue: { ...DEFAULT_APP_CONFIG, httpTimeoutMs: 1000 } },
      ],
    });
    http = TestBed.inject(HttpClient);
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    controller.verify();
    vi.useRealTimers();
  });

  it('normalizes HTTP errors into ApiError', () => {
    let received: unknown;
    http.get('/api/v1/customers').subscribe({ error: (error: unknown) => (received = error) });

    controller
      .expectOne('/api/v1/customers')
      .flush(errorBody('404', 'Customer not found', 'missing'), { status: 404, statusText: 'Not Found' });

    expect(received).toBeInstanceOf(ApiError);
    expect((received as ApiError).kind).toBe('not-found');
    expect((received as ApiError).apiMessage).toBe('Customer not found');
  });

  it('applies the client timeout without retrying', () => {
    let received: unknown;
    http.post('/api/v1/payments', '{}').subscribe({ error: (error: unknown) => (received = error) });
    const request = controller.expectOne('/api/v1/payments');

    vi.advanceTimersByTime(1001);

    expect((received as ApiError).kind).toBe('timeout');
    expect(request.cancelled).toBe(true);
    controller.expectNone('/api/v1/payments');
  });

  it('ignores requests outside the API', () => {
    let received: unknown;
    http.get('/assets/config.json').subscribe({ error: (error: unknown) => (received = error) });

    controller.expectOne('/assets/config.json').flush('', { status: 500, statusText: 'Error' });

    expect(received).not.toBeInstanceOf(ApiError);
  });
});
