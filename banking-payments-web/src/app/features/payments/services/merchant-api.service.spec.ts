import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MERCHANTS_JSON, provideApiTesting, successBody } from '../../../../testing/api-testing';
import { Merchant } from '../../../core/models/banking.model';
import { MerchantApiService } from './merchant-api.service';

describe('MerchantApiService', () => {
  it('GET /merchants returns the merchants', () => {
    TestBed.configureTestingModule({ providers: provideApiTesting() });
    const controller = TestBed.inject(HttpTestingController);
    let merchants: readonly Merchant[] = [];

    TestBed.inject(MerchantApiService)
      .getMerchants()
      .subscribe((result) => (merchants = result));
    controller.expectOne('/api/v1/merchants').flush(successBody(MERCHANTS_JSON));

    expect(merchants.map((merchant) => merchant.name)).toEqual(['Tech Store', 'Supermarket']);
    controller.verify();
  });
});
