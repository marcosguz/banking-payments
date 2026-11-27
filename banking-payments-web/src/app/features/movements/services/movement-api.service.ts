import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { Page } from '../../../core/models/api-envelope.model';
import { Movement } from '../../../core/models/banking.model';
import { EntityId } from '../../../core/models/entity-id.model';
import { ApiClient } from '../../../core/services/api-client.service';
import { PageRequest } from '../../../shared/utils/pagination.utils';

@Injectable({ providedIn: 'root' })
export class MovementApiService {
  private readonly api = inject(ApiClient);

  getMovements(customerId: EntityId, accountId: EntityId, page: PageRequest): Observable<Page<Movement>> {
    return this.api
      .get<Page<Movement>>(
        `/customers/${encodeURIComponent(customerId)}/accounts/${encodeURIComponent(accountId)}/movements`,
        { page: page.page, size: page.size },
      )
      .pipe(map((response) => response.data));
  }
}
