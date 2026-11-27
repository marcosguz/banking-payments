import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { TableLazyLoadEvent, TableModule } from 'primeng/table';
import { TooltipModule } from 'primeng/tooltip';
import { catchError, map, Observable, of, startWith, Subject, switchMap } from 'rxjs';
import { APP_CONFIG } from '../../../../core/config/app-config';
import { Page } from '../../../../core/models/api-envelope.model';
import { ApiError } from '../../../../core/models/api-error.model';
import { Payment } from '../../../../core/models/banking.model';
import { EntityId } from '../../../../core/models/entity-id.model';
import { errorState, idleState, LoadState, loadingState, successState } from '../../../../core/models/load-state.model';
import { CustomerContextService } from '../../../../core/services/customer-context.service';
import { ErrorStateComponent } from '../../../../shared/components/error-state/error-state.component';
import { PaymentStatusTagComponent } from '../../../../shared/components/payment-status-tag/payment-status-tag.component';
import { maskAccountNumber, MaskedAccountPipe } from '../../../../shared/pipes/masked-account.pipe';
import { MoneyPipe } from '../../../../shared/pipes/money.pipe';
import { firstRowOf, lastValidPage, PageRequest, toPageRequest } from '../../../../shared/utils/pagination.utils';
import { AccountStore } from '../../../accounts/services/account.store';
import { PaymentApiService } from '../../services/payment-api.service';

const ALL_ACCOUNTS = 'ALL';

interface HistoryQuery {
  readonly customerId: EntityId;
  readonly accountId: EntityId | null;
  readonly request: PageRequest;
}

interface QueryResult {
  readonly query: HistoryQuery;
  readonly state: LoadState<Page<Payment>>;
}

@Component({
  selector: 'bp-payments-history-page',
  imports: [
    FormsModule,
    RouterLink,
    DatePipe,
    ButtonModule,
    SelectModule,
    TableModule,
    TooltipModule,
    MoneyPipe,
    MaskedAccountPipe,
    PaymentStatusTagComponent,
    ErrorStateComponent,
  ],
  templateUrl: './payments-history-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PaymentsHistoryPageComponent {
  private readonly paymentApi = inject(PaymentApiService);
  private readonly queries = new Subject<HistoryQuery>();
  protected readonly config = inject(APP_CONFIG);
  protected readonly context = inject(CustomerContextService);
  protected readonly accountStore = inject(AccountStore);

  protected readonly accountFilter = signal<string>(ALL_ACCOUNTS);
  protected readonly pageRequest = signal<PageRequest>({ page: 0, size: this.config.defaultPageSize });
  protected readonly state = signal<LoadState<Page<Payment>>>(idleState());
  protected readonly pageSizeOptions = [...this.config.pageSizeOptions];

  protected readonly filterOptions = computed(() => [
    { label: 'Todas las cuentas', value: ALL_ACCOUNTS },
    ...this.accountStore.accounts().map((account) => ({
      label: maskAccountNumber(account.accountNumber),
      value: account.accountId,
    })),
  ]);
  protected readonly rows = computed<Payment[]>(() => [...(this.state().data?.content ?? [])]);
  protected readonly totalRecords = computed(() => this.state().data?.totalElements ?? 0);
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
          this.accountFilter.set(ALL_ACCOUNTS);
          this.pageRequest.set({ page: 0, size: this.pageRequest().size });
          this.accountStore.refresh();
          this.load();
        });
      }
    });
  }

  protected onLazyLoad(event: TableLazyLoadEvent): void {
    this.pageRequest.set(toPageRequest(event, this.pageRequest()));
    this.load();
  }

  protected onFilterChange(value: string): void {
    this.accountFilter.set(value);
    this.pageRequest.set({ page: 0, size: this.pageRequest().size });
    this.load();
  }

  protected load(): void {
    const customerId = this.context.selectedCustomerId();
    if (customerId === null) {
      return;
    }
    const filter = this.accountFilter();
    this.queries.next({
      customerId,
      accountId: filter === ALL_ACCOUNTS ? null : filter,
      request: this.pageRequest(),
    });
  }

  protected accountNumberOf(accountId: EntityId): string | null {
    return this.accountStore.findAccount(accountId)?.accountNumber ?? null;
  }

  private fetch(query: HistoryQuery): Observable<QueryResult> {
    const previous = this.state().data;
    return this.paymentApi.getPayments(query.customerId, query.request, query.accountId).pipe(
      map((page) => ({ query, state: successState(page) })),
      catchError((error: ApiError) => of({ query, state: errorState<Page<Payment>>(error, previous) })),
      startWith({ query, state: loadingState(previous) }),
    );
  }

  private apply(result: QueryResult): void {
    if (result.query.customerId !== this.context.selectedCustomerId()) {
      return;
    }
    const page = result.state.data;
    const fallbackPage =
      result.state.status === 'success' && page !== null
        ? lastValidPage(result.query.request, page.totalPages, page.content.length)
        : null;
    if (fallbackPage !== null) {
      this.pageRequest.set({ page: fallbackPage, size: result.query.request.size });
      this.load();
      return;
    }
    this.state.set(result.state);
  }
}
