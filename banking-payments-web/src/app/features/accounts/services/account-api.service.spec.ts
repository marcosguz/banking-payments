import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { accountsJson, provideApiTesting, successBody } from '../../../../testing/api-testing';
import { Account } from '../../../core/models/banking.model';
import { AccountApiService } from './account-api.service';

describe('AccountApiService', () => {
  let service: AccountApiService;
  let controller: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: provideApiTesting() });
    service = TestBed.inject(AccountApiService);
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => controller.verify());

  it('GET /customers/{customerId}/accounts returns exact balances', () => {
    let accounts: readonly Account[] = [];
    service.getAccounts('1').subscribe((result) => (accounts = result));

    const request = controller.expectOne('/api/v1/customers/1/accounts');
    expect(request.request.method).toBe('GET');
    request.flush(successBody(accountsJson(1, ['99999999999999999.99', '0.10'])));

    expect(accounts.map((account) => account.balance.toFixed(2))).toEqual(['99999999999999999.99', '0.10']);
    expect(accounts[0].accountId).toBe('11');
  });

  it('GET /customers/{customerId}/accounts/{accountId} returns one account', () => {
    let account: Account | undefined;
    service.getAccount('1', '11').subscribe((result) => (account = result));

    controller
      .expectOne('/api/v1/customers/1/accounts/11')
      .flush(
        successBody('{"accountId":11,"customerId":1,"accountNumber":"1000000001","balance":5000.00,"currency":"USD"}'),
      );

    expect(account?.balance.toFixed(2)).toBe('5000.00');
  });

  it('keeps identifiers above the safe integer range unchanged in the route', () => {
    service.getAccount('9007199254740993', '9223372036854775807').subscribe();

    controller
      .expectOne('/api/v1/customers/9007199254740993/accounts/9223372036854775807')
      .flush(successBody('{"accountId":1,"customerId":1,"accountNumber":"1","balance":1.00,"currency":"USD"}'));
  });
});
