import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { accountsJson, CUSTOMERS_JSON, provideApiTesting, successBody } from '../../../../testing/api-testing';
import { CustomerContextService } from '../../../core/services/customer-context.service';
import { AccountStore } from './account.store';

describe('AccountStore', () => {
  let controller: HttpTestingController;
  let context: CustomerContextService;
  let store: AccountStore;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: provideApiTesting() });
    controller = TestBed.inject(HttpTestingController);
    context = TestBed.inject(CustomerContextService);
    store = TestBed.inject(AccountStore);
    context.initialize();
    controller.expectOne('/api/v1/customers').flush(successBody(CUSTOMERS_JSON));
  });

  afterEach(() => {
    controller.verify();
    sessionStorage.clear();
  });

  it('loads accounts and computes the exact consolidated balance', () => {
    store.refresh();
    expect(store.status()).toBe('loading');

    controller
      .expectOne('/api/v1/customers/1/accounts')
      .flush(successBody(accountsJson(1, ['0.10', '0.20', '99999999999999999.99'])));

    expect(store.status()).toBe('success');
    expect(store.accounts().length).toBe(3);
    expect(store.totalBalance().toFixed(2)).toBe('100000000000000000.29');
  });

  it('represents an empty result and an error', () => {
    store.refresh();
    controller.expectOne('/api/v1/customers/1/accounts').flush(successBody('[]'));
    expect(store.loaded()).toBe(true);
    expect(store.accounts()).toEqual([]);

    store.refresh();
    controller.expectOne('/api/v1/customers/1/accounts').flush('', { status: 500, statusText: 'Error' });
    expect(store.status()).toBe('error');
    expect(store.error()?.kind).toBe('server');
  });

  it('keeps the confirmed data visible when a later refresh fails', () => {
    store.refresh();
    controller.expectOne('/api/v1/customers/1/accounts').flush(successBody(accountsJson(1, ['10.00'])));

    store.refresh();
    controller.expectOne('/api/v1/customers/1/accounts').flush('', { status: 503, statusText: 'Unavailable' });

    expect(store.status()).toBe('error');
    expect(store.totalBalance().toFixed(2)).toBe('10.00');
  });

  it('never exposes accounts of the previous customer, including late responses', () => {
    store.refresh();
    const lateRequest = controller.expectOne('/api/v1/customers/1/accounts');

    context.select('2');
    expect(store.accounts()).toEqual([]);
    store.refresh();
    const currentRequest = controller.expectOne('/api/v1/customers/2/accounts');

    expect(lateRequest.cancelled).toBe(true);
    currentRequest.flush(successBody(accountsJson(2, ['2500.00'])));
    expect(store.accounts().map((account) => account.customerId)).toEqual(['2']);
  });

  it('hides data immediately after a customer change even without a new request', () => {
    store.refresh();
    controller.expectOne('/api/v1/customers/1/accounts').flush(successBody(accountsJson(1, ['5000.00'])));

    context.select('2');

    expect(store.accounts()).toEqual([]);
    expect(store.totalBalance().toFixed(2)).toBe('0.00');
  });
});
