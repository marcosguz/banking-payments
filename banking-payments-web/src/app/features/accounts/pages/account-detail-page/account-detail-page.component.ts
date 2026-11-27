import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { SkeletonModule } from 'primeng/skeleton';
import { catchError, map, of, startWith, Subject, switchMap, combineLatest } from 'rxjs';
import { ApiError } from '../../../../core/models/api-error.model';
import { Account } from '../../../../core/models/banking.model';
import { errorState, idleState, LoadState, loadingState, successState } from '../../../../core/models/load-state.model';
import { CustomerContextService } from '../../../../core/services/customer-context.service';
import { toUserMessage } from '../../../../core/services/error-message.mapper';
import { EmptyStateComponent } from '../../../../shared/components/empty-state/empty-state.component';
import { ErrorStateComponent } from '../../../../shared/components/error-state/error-state.component';
import { MaskedAccountPipe } from '../../../../shared/pipes/masked-account.pipe';
import { MoneyPipe } from '../../../../shared/pipes/money.pipe';
import { toEntityId } from '../../../../shared/utils/entity-id.utils';
import { AccountApiService } from '../../services/account-api.service';

@Component({
  selector: 'bp-account-detail-page',
  imports: [
    ButtonModule,
    SkeletonModule,
    RouterLink,
    MoneyPipe,
    MaskedAccountPipe,
    EmptyStateComponent,
    ErrorStateComponent,
  ],
  templateUrl: './account-detail-page.component.html',
  styleUrl: './account-detail-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountDetailPageComponent {
  private readonly accountApi = inject(AccountApiService);
  private readonly context = inject(CustomerContextService);
  private readonly reload = new Subject<void>();

  readonly accountId = input<string>('');

  protected readonly validAccountId = computed(() => toEntityId(this.accountId()));
  protected readonly state = signal<LoadState<Account>>(idleState());
  protected readonly notFound = computed(
    () => this.state().error?.kind === 'not-found' || this.validAccountId() === null,
  );
  protected readonly notFoundMessage = computed(() => {
    const error = this.state().error;
    return error !== null ? toUserMessage(error) : 'El identificador de la cuenta no es válido.';
  });

  constructor() {
    combineLatest([toObservable(this.context.selectedCustomerId), toObservable(this.validAccountId)])
      .pipe(
        switchMap(([customerId, accountId]) =>
          this.reload.pipe(
            startWith(undefined),
            switchMap(() =>
              customerId === null || accountId === null
                ? of(idleState<Account>())
                : this.accountApi.getAccount(customerId, accountId).pipe(
                    map((account) => successState(account)),
                    catchError((error: ApiError) => of(errorState<Account>(error))),
                    startWith(loadingState<Account>()),
                  ),
            ),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((state) => this.state.set(state));
  }

  protected retry(): void {
    this.reload.next();
  }
}
