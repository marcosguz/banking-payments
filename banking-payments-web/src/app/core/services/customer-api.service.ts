import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { Customer } from '../models/banking.model';
import { ApiClient } from './api-client.service';

@Injectable({ providedIn: 'root' })
export class CustomerApiService {
  private readonly api = inject(ApiClient);

  getCustomers(): Observable<readonly Customer[]> {
    return this.api.get<readonly Customer[]>('/customers').pipe(map((response) => response.data));
  }
}
