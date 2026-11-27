import { computed, inject, Injectable, signal } from '@angular/core';
import { SESSION_STORAGE } from '../config/browser-storage';
import { ApiError } from '../models/api-error.model';
import { Customer } from '../models/banking.model';
import { EntityId } from '../models/entity-id.model';
import { errorState, idleState, LoadState, loadingState, successState } from '../models/load-state.model';
import { CustomerApiService } from './customer-api.service';
import { IdempotencyService } from './idempotency.service';

export const SELECTED_CUSTOMER_STORAGE_KEY = 'banking-payments.customerId';

export type CustomerSelectionResult = 'changed' | 'unchanged' | 'blocked' | 'unknown-customer';

@Injectable({ providedIn: 'root' })
export class CustomerContextService {
  private readonly api = inject(CustomerApiService);
  private readonly storage = inject(SESSION_STORAGE);
  private readonly idempotency = inject(IdempotencyService);

  private readonly customersState = signal<LoadState<readonly Customer[]>>(idleState());
  private readonly selectedId = signal<EntityId | null>(null);

  readonly customers = computed(() => this.customersState().data ?? []);
  readonly status = computed(() => this.customersState().status);
  readonly error = computed<ApiError | null>(() => this.customersState().error);
  readonly selectedCustomerId = this.selectedId.asReadonly();
  readonly selectedCustomer = computed(
    () => this.customers().find((customer) => customer.customerId === this.selectedId()) ?? null,
  );

  readonly selectionLocked = this.idempotency.hasPending;

  initialize(): void {
    this.customersState.set(loadingState(this.customersState().data));
    this.api.getCustomers().subscribe({
      next: (customers) => {
        this.customersState.set(successState(customers));
        this.restoreSelection(customers);
      },
      error: (error: ApiError) => this.customersState.set(errorState(error)),
    });
  }

  select(customerId: EntityId): CustomerSelectionResult {
    if (customerId === this.selectedId()) {
      return 'unchanged';
    }
    if (this.selectionLocked()) {
      return 'blocked';
    }
    if (!this.customers().some((customer) => customer.customerId === customerId)) {
      return 'unknown-customer';
    }
    this.applySelection(customerId);
    return 'changed';
  }

  private restoreSelection(customers: readonly Customer[]): void {
    const stored = this.storage.getItem(SELECTED_CUSTOMER_STORAGE_KEY);
    const restored = customers.find((customer) => customer.customerId === stored);
    const selected = restored ?? customers[0] ?? null;
    if (selected === null) {
      this.storage.removeItem(SELECTED_CUSTOMER_STORAGE_KEY);
      this.selectedId.set(null);
      return;
    }
    this.applySelection(selected.customerId);
  }

  private applySelection(customerId: EntityId): void {
    this.selectedId.set(customerId);
    this.storage.setItem(SELECTED_CUSTOMER_STORAGE_KEY, customerId);
  }
}
