import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, map, Observable, of, startWith, Subject, switchMap } from 'rxjs';
import { ApiError } from '../../../core/models/api-error.model';
import { Account } from '../../../core/models/banking.model';
import { EntityId } from '../../../core/models/entity-id.model';
import { errorState, idleState, LoadState, loadingState, successState } from '../../../core/models/load-state.model';
import { CustomerContextService } from '../../../core/services/customer-context.service';
import { sumMoney } from '../../../shared/utils/money.utils';
import { AccountApiService } from './account-api.service';

interface OwnedState {
  readonly customerId: EntityId | null;
  readonly state: LoadState<readonly Account[]>;
}

@Injectable({ providedIn: 'root' })
export class AccountStore {
  private readonly api = inject(AccountApiService);
  private readonly context = inject(CustomerContextService);
  private readonly requests = new Subject<EntityId>();
  private readonly owned = signal<OwnedState>({ customerId: null, state: idleState() });

  private readonly current = computed(() => {
    const owned = this.owned();
    return owned.customerId !== null && owned.customerId === this.context.selectedCustomerId()
      ? owned.state
      : idleState<readonly Account[]>();
  });

  readonly accounts = computed(() => this.current().data ?? []);
  readonly status = computed(() => this.current().status);
  readonly error = computed<ApiError | null>(() => this.current().error);
  readonly loaded = computed(() => this.current().data !== null);
  readonly totalBalance = computed(() => sumMoney(this.accounts().map((account) => account.balance)));

  constructor() {
    this.requests
      .pipe(
        switchMap((customerId) => this.fetch(customerId)),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe((owned) => this.owned.set(owned));
  }

  refresh(): void {
    const customerId = this.context.selectedCustomerId();
    if (customerId !== null) {
      this.requests.next(customerId);
    }
  }

  findAccount(accountId: EntityId | null): Account | null {
    return this.accounts().find((account) => account.accountId === accountId) ?? null;
  }

  private fetch(customerId: EntityId): Observable<OwnedState> {
    const previous = this.owned().customerId === customerId ? this.owned().state.data : null;
    return this.api.getAccounts(customerId).pipe(
      map((accounts) => ({ customerId, state: successState(accounts) })),
      catchError((error: ApiError) => of({ customerId, state: errorState<readonly Account[]>(error, previous) })),
      startWith({ customerId, state: loadingState(previous) }),
    );
  }
}
