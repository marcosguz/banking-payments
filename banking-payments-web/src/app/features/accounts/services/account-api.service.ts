import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { Account } from '../../../core/models/banking.model';
import { EntityId } from '../../../core/models/entity-id.model';
import { ApiClient } from '../../../core/services/api-client.service';

@Injectable({ providedIn: 'root' })
export class AccountApiService {
  private readonly api = inject(ApiClient);

  getAccounts(customerId: EntityId): Observable<readonly Account[]> {
    return this.api
      .get<readonly Account[]>(`/customers/${encodeURIComponent(customerId)}/accounts`)
      .pipe(map((response) => response.data));
  }

  getAccount(customerId: EntityId, accountId: EntityId): Observable<Account> {
    return this.api
      .get<Account>(`/customers/${encodeURIComponent(customerId)}/accounts/${encodeURIComponent(accountId)}`)
      .pipe(map((response) => response.data));
  }
}
