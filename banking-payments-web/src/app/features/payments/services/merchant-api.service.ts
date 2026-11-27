import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { Merchant } from '../../../core/models/banking.model';
import { ApiClient } from '../../../core/services/api-client.service';

@Injectable({ providedIn: 'root' })
export class MerchantApiService {
  private readonly api = inject(ApiClient);

  getMerchants(): Observable<readonly Merchant[]> {
    return this.api.get<readonly Merchant[]>('/merchants').pipe(map((response) => response.data));
  }
}
