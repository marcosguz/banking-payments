import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { SkeletonModule } from 'primeng/skeleton';
import { TableLazyLoadEvent, TableModule } from 'primeng/table';
import { catchError, map, Observable, of, startWith, Subject, switchMap } from 'rxjs';
import { APP_CONFIG } from '../../../../core/config/app-config';
import { Page } from '../../../../core/models/api-envelope.model';
import { ApiError } from '../../../../core/models/api-error.model';
import { Account, Movement } from '../../../../core/models/banking.model';
import { EntityId } from '../../../../core/models/entity-id.model';
import { errorState, idleState, LoadState, loadingState, successState } from '../../../../core/models/load-state.model';
import { MovementType } from '../../../../core/models/movement-type.enum';
import { CustomerContextService } from '../../../../core/services/customer-context.service';
import { EmptyStateComponent } from '../../../../shared/components/empty-state/empty-state.component';
import { ErrorStateComponent } from '../../../../shared/components/error-state/error-state.component';
import { maskAccountNumber, MaskedAccountPipe } from '../../../../shared/pipes/masked-account.pipe';
import { MoneyDirection, MoneyPipe } from '../../../../shared/pipes/money.pipe';
import { toEntityId } from '../../../../shared/utils/entity-id.utils';
import { firstRowOf, lastValidPage, PageRequest, toPageRequest } from '../../../../shared/utils/pagination.utils';
import { AccountApiService } from '../../../accounts/services/account-api.service';
import { AccountStore } from '../../../accounts/services/account.store';
import { MovementApiService } from '../../services/movement-api.service';

interface MovementsQuery {
  readonly customerId: EntityId;
  readonly accountId: EntityId;
  readonly request: PageRequest;
}

interface MovementsResult {
  readonly query: MovementsQuery;
  readonly movements: LoadState<Page<Movement>>;
  readonly account: LoadState<Account>;
}

const TYPE_LABELS: Readonly<Record<MovementType, string>> = {
  [MovementType.Payment]: 'Pago (débito)',
  [MovementType.Refund]: 'Devolución (crédito)',
};

@Component({
  selector: 'bp-movements-page',
  imports: [
    FormsModule,
    RouterLink,
    DatePipe,
    ButtonModule,
    SelectModule,
    SkeletonModule,
    TableModule,
    MoneyPipe,
    MaskedAccountPipe,
    EmptyStateComponent,
    ErrorStateComponent,
  ],
  templateUrl: './movements-page.component.html',
  styleUrl: './movements-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MovementsPageComponent {
  private readonly movementApi = inject(MovementApiService);
  private readonly accountApi = inject(AccountApiService);
  private readonly queries = new Subject<MovementsQuery>();
  protected readonly config = inject(APP_CONFIG);
  protected readonly context = inject(CustomerContextService);
  protected readonly accountStore = inject(AccountStore);

  readonly accountId = input<string | undefined>(undefined);

  protected readonly selectedAccountId = signal<EntityId | null>(null);
  protected readonly pageRequest = signal<PageRequest>({ page: 0, size: this.config.defaultPageSize });
  protected readonly movements = signal<LoadState<Page<Movement>>>(idleState());
  protected readonly account = signal<LoadState<Account>>(idleState());
  protected readonly pageSizeOptions = [...this.config.pageSizeOptions];

  protected readonly accountOptions = computed(() =>
    this.accountStore.accounts().map((account) => ({
      label: maskAccountNumber(account.accountNumber),
      value: account.accountId,
    })),
  );
  protected readonly rows = computed<Movement[]>(() => [...(this.movements().data?.content ?? [])]);
  protected readonly totalRecords = computed(() => this.movements().data?.totalElements ?? 0);
  protected readonly first = computed(() => firstRowOf(this.pageRequest()));

  constructor() {
    this.queries
      .pipe(
        switchMap((query) => this.fetch(query)),
        takeUntilDestroyed(),
      )
      .subscribe((result) => this.apply(result));

    effect(() => {
      if (this.context.selectedCustomerId() !== null) {
        untracked(() => {
          this.selectedAccountId.set(null);
          this.movements.set(idleState());
          this.account.set(idleState());
          this.accountStore.refresh();
        });
      }
    });
    effect(() => {
      const preselected = this.accountStore.findAccount(toEntityId(this.accountId()));
      untracked(() => {
        if (preselected !== null && this.selectedAccountId() === null) {
          this.onAccountChange(preselected.accountId);
        }
      });
    });
  }

  protected onAccountChange(accountId: EntityId | null): void {
    this.selectedAccountId.set(accountId);
    this.pageRequest.set({ page: 0, size: this.pageRequest().size });
    this.movements.set(idleState());
    this.account.set(idleState());
    this.load();
  }

  protected onLazyLoad(event: TableLazyLoadEvent): void {
    this.pageRequest.set(toPageRequest(event, this.pageRequest()));
    this.load();
  }

  protected load(): void {
    const customerId = this.context.selectedCustomerId();
    const accountId = this.selectedAccountId();
    if (customerId !== null && accountId !== null) {
      this.queries.next({ customerId, accountId, request: this.pageRequest() });
    }
  }

  protected typeLabel(type: MovementType): string {
    return TYPE_LABELS[type];
  }

  protected direction(type: MovementType): MoneyDirection {
    return type === MovementType.Payment ? 'debit' : 'credit';
  }

  private fetch(query: MovementsQuery): Observable<MovementsResult> {
    const previousMovements = this.movements().data;
    const previousAccount = this.account().data;
    const movements$ = this.movementApi.getMovements(query.customerId, query.accountId, query.request).pipe(
      map((page) => successState(page)),
      catchError((error: ApiError) => of(errorState<Page<Movement>>(error, previousMovements))),
    );
    const account$ = this.accountApi.getAccount(query.customerId, query.accountId).pipe(
      map((account) => successState(account)),
      catchError((error: ApiError) => of(errorState<Account>(error, previousAccount))),
    );
    return account$.pipe(
      switchMap((account) => movements$.pipe(map((movements) => ({ query, movements, account })))),
      startWith({ query, movements: loadingState(previousMovements), account: loadingState(previousAccount) }),
    );
  }

  private apply(result: MovementsResult): void {
    const { query } = result;
    if (query.customerId !== this.context.selectedCustomerId() || query.accountId !== this.selectedAccountId()) {
      return;
    }
    const page = result.movements.data;
    const fallbackPage =
      result.movements.status === 'success' && page !== null
        ? lastValidPage(query.request, page.totalPages, page.content.length)
        : null;
    if (fallbackPage !== null) {
      this.pageRequest.set({ page: fallbackPage, size: query.request.size });
      this.load();
      return;
    }
    this.movements.set(result.movements);
    this.account.set(result.account);
  }
}
