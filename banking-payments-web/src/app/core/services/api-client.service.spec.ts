import { HttpContext } from '@angular/common/http';
import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideApiTesting, successBody } from '../../../testing/api-testing';
import { ApiError } from '../models/api-error.model';
import { ApiClient } from './api-client.service';

describe('ApiClient', () => {
  let api: ApiClient;
  let controller: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: provideApiTesting() });
    api = TestBed.inject(ApiClient);
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => controller.verify());

  it('returns data and header of a success envelope', () => {
    let received: unknown;
    api.get<unknown>('/merchants').subscribe((response) => (received = response));

    controller.expectOne('/api/v1/merchants').flush(successBody('[]', 'trace-9'));

    expect(received).toEqual({
      data: [],
      header: { applicationId: 'banking-payments-api', uuid: 'trace-9', transactionTime: '2026-11-26T23:30:00Z' },
    });
  });

  it.each([
    ['HTML instead of JSON', '<html>ok</html>'],
    ['JSON without envelope', '{"customerId":1}'],
    ['envelope without data', successBody('null')],
  ])('reports %s as an invalid response', (_case, body) => {
    let received: unknown;
    api.get<unknown>('/customers').subscribe({ error: (error: unknown) => (received = error) });

    controller.expectOne('/api/v1/customers').flush(body);

    expect((received as ApiError).kind).toBe('invalid-response');
    expect((received as ApiError).outcomeUncertain).toBe(true);
  });

  it('sends POST bodies untouched as application/json', () => {
    api.post<unknown>('/payments', '{"amount":150.00}', new HttpContext()).subscribe();

    const request = controller.expectOne('/api/v1/payments');
    expect(request.request.body).toBe('{"amount":150.00}');
    expect(request.request.headers.get('Content-Type')).toBe('application/json');
    request.flush(successBody('{}'));
  });
});
