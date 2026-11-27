import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CUSTOMERS_JSON, provideApiTesting, successBody } from '../../../testing/api-testing';
import { Customer } from '../models/banking.model';
import { CustomerApiService } from './customer-api.service';

describe('CustomerApiService', () => {
  it('GET /customers returns the customer list', () => {
    TestBed.configureTestingModule({ providers: provideApiTesting() });
    const controller = TestBed.inject(HttpTestingController);
    let customers: readonly Customer[] = [];

    TestBed.inject(CustomerApiService)
      .getCustomers()
      .subscribe((result) => (customers = result));
    const request = controller.expectOne('/api/v1/customers');
    request.flush(successBody(CUSTOMERS_JSON));

    expect(request.request.method).toBe('GET');
    expect(customers.map((customer) => customer.customerId)).toEqual(['1', '2']);
    controller.verify();
  });
});
