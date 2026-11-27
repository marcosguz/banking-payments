import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CUSTOMERS_JSON, provideApiTesting, successBody } from '../../../testing/api-testing';
import { SESSION_STORAGE } from '../config/browser-storage';
import { OperationType } from '../models/operation-type.enum';
import { CustomerContextService, SELECTED_CUSTOMER_STORAGE_KEY } from './customer-context.service';
import { IdempotencyService } from './idempotency.service';

describe('CustomerContextService', () => {
  let storage: Storage;
  let http: HttpTestingController;

  function setUp(stored: string | null = null): CustomerContextService {
    storage = window.sessionStorage;
    storage.clear();
    if (stored !== null) {
      storage.setItem(SELECTED_CUSTOMER_STORAGE_KEY, stored);
    }
    TestBed.configureTestingModule({
      providers: [...provideApiTesting(), { provide: SESSION_STORAGE, useValue: storage }],
    });
    http = TestBed.inject(HttpTestingController);
    return TestBed.inject(CustomerContextService);
  }

  afterEach(() => {
    http.verify();
    storage.clear();
  });

  it('selects the first customer on a first visit and persists only its identifier', () => {
    const context = setUp();

    context.initialize();
    http.expectOne('/api/v1/customers').flush(successBody(CUSTOMERS_JSON));

    expect(context.selectedCustomerId()).toBe('1');
    expect(context.selectedCustomer()?.name).toBe('James Wilson');
    expect(storage.getItem(SELECTED_CUSTOMER_STORAGE_KEY)).toBe('1');
    expect(storage.length).toBe(1);
  });

  it('restores a stored customer that still exists', () => {
    const context = setUp('2');

    context.initialize();
    http.expectOne('/api/v1/customers').flush(successBody(CUSTOMERS_JSON));

    expect(context.selectedCustomerId()).toBe('2');
  });

  it('replaces a stored identifier that no longer exists with the first customer', () => {
    const context = setUp('99');

    context.initialize();
    http.expectOne('/api/v1/customers').flush(successBody(CUSTOMERS_JSON));

    expect(context.selectedCustomerId()).toBe('1');
    expect(storage.getItem(SELECTED_CUSTOMER_STORAGE_KEY)).toBe('1');
  });

  it('shows an empty context when there are no customers', () => {
    const context = setUp('1');

    context.initialize();
    http.expectOne('/api/v1/customers').flush(successBody('[]'));

    expect(context.status()).toBe('success');
    expect(context.selectedCustomerId()).toBeNull();
    expect(storage.getItem(SELECTED_CUSTOMER_STORAGE_KEY)).toBeNull();
  });

  it('exposes the load error so that the view can offer a retry', () => {
    const context = setUp();

    context.initialize();
    http.expectOne('/api/v1/customers').flush('', { status: 503, statusText: 'Service Unavailable' });

    expect(context.status()).toBe('error');
    expect(context.error()?.kind).toBe('unavailable');
  });

  it('changes customer and rejects unknown identifiers', () => {
    const context = setUp();
    context.initialize();
    http.expectOne('/api/v1/customers').flush(successBody(CUSTOMERS_JSON));

    expect(context.select('2')).toBe('changed');
    expect(context.select('2')).toBe('unchanged');
    expect(context.select('77')).toBe('unknown-customer');
    expect(context.selectedCustomerId()).toBe('2');
    expect(storage.getItem(SELECTED_CUSTOMER_STORAGE_KEY)).toBe('2');
  });

  it('blocks a customer change while a financial operation is pending', () => {
    const context = setUp();
    context.initialize();
    http.expectOne('/api/v1/customers').flush(successBody(CUSTOMERS_JSON));
    TestBed.inject(IdempotencyService).begin(OperationType.Payment, '1', '/payments', '{}');

    expect(context.select('2')).toBe('blocked');
    expect(context.selectedCustomerId()).toBe('1');
  });
});
