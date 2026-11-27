import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { SkeletonModule } from 'primeng/skeleton';
import { TableModule } from 'primeng/table';
import { MessageModule } from 'primeng/message';
import { catchError, combineLatest, map, of, startWith, Subject, switchMap } from 'rxjs';
import { ApiError } from '../../../../core/models/api-error.model';
import { PaymentDetail, Refund } from '../../../../core/models/banking.model';
import { errorState, idleState, LoadState, loadingState, successState } from '../../../../core/models/load-state.model';
import { PaymentStatus } from '../../../../core/models/payment-status.enum';
import { CustomerContextService } from '../../../../core/services/customer-context.service';
import { toUserMessage } from '../../../../core/services/error-message.mapper';
import { EmptyStateComponent } from '../../../../shared/components/empty-state/empty-state.component';
import { ErrorStateComponent } from '../../../../shared/components/error-state/error-state.component';
import { PaymentStatusTagComponent } from '../../../../shared/components/payment-status-tag/payment-status-tag.component';
import { MaskedAccountPipe } from '../../../../shared/pipes/masked-account.pipe';
import { MoneyPipe } from '../../../../shared/pipes/money.pipe';
import { toEntityId } from '../../../../shared/utils/entity-id.utils';
import { AccountStore } from '../../../accounts/services/account.store';
import { RefundDialogComponent } from '../../../refunds/components/refund-dialog/refund-dialog.component';
import { PaymentApiService } from '../../services/payment-api.service';
import { IdempotencyService } from '../../../../core/services/idempotency.service';
import { RefundFlowService } from '../../../refunds/services/refund-flow.service';

@Component({
  selector: 'bp-payment-detail-page',
  imports: [
    DatePipe,
    RouterLink,
    ButtonModule,
    MessageModule,
    SkeletonModule,
    SkeletonModule,
    TableModule,
    MoneyPipe,
    MaskedAccountPipe,
    PaymentStatusTagComponent,
    EmptyStateComponent,
    ErrorStateComponent,
    RefundDialogComponent,
  ],
  templateUrl: './payment-detail-page.component.html',
  styleUrl: './payment-detail-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PaymentDetailPageComponent {
  private readonly paymentApi = inject(PaymentApiService);
  private readonly context = inject(CustomerContextService);
  private readonly idempotency = inject(IdempotencyService);
  private readonly refundFlow = inject(RefundFlowService);
  private readonly reloads = new Subject<void>();
  protected readonly accountStore = inject(AccountStore);

  readonly paymentId = input<string>('');

  protected readonly validPaymentId = computed(() => toEntityId(this.paymentId()));
  protected readonly state = signal<LoadState<PaymentDetail>>(idleState());
  protected readonly refundDialogOpen = signal(false);
  protected readonly notFound = computed(
    () => this.validPaymentId() === null || this.state().error?.kind === 'not-found',
  );
  protected readonly notFoundMessage = computed(() => {
    const error = this.state().error;
    return error !== null ? toUserMessage(error) : 'El identificador del pago no es válido.';
  });

  protected readonly hasOwnPendingRefund = computed(() => {
    const payment = this.state().data;
    const pending = this.refundFlow.operation.operation();

    return (
      payment !== null &&
      pending !== null &&
      this.refundFlow.operation.locked() &&
      pending.customerId === this.context.selectedCustomerId() &&
      this.refundFlow.operationPaymentId() === payment.paymentId
    );
  });

  protected readonly otherOperationPending = computed(
    () => this.idempotency.hasPending() && !this.hasOwnPendingRefund(),
  );

  protected readonly canRefund = computed(() => {
    const payment = this.state().data;

    return (
      payment !== null &&
      !this.idempotency.hasPending() &&
      payment.status !== PaymentStatus.Refunded &&
      payment.refundableAmount.gt(0)
    );
  });

  protected readonly refunds = computed<Refund[]>(() => [...(this.state().data?.refunds ?? [])]);
  protected readonly accountNumber = computed(() => {
    const payment = this.state().data;
    return payment !== null ? (this.accountStore.findAccount(payment.accountId)?.accountNumber ?? null) : null;
  });

  constructor() {
    combineLatest([toObservable(this.context.selectedCustomerId), toObservable(this.validPaymentId)])
      .pipe(
        switchMap(([customerId, paymentId]) =>
          this.reloads.pipe(
            map(() => true),
            startWith(false),
            switchMap((keepPrevious) => {
              const previous = keepPrevious ? this.state().data : null;
              return customerId === null || paymentId === null
                ? of(idleState<PaymentDetail>())
                : this.paymentApi.getPaymentDetail(paymentId, customerId).pipe(
                    map((detail) => successState(detail)),
                    catchError((error: ApiError) => of(errorState<PaymentDetail>(error, previous))),
                    startWith(loadingState<PaymentDetail>(previous)),
                  );
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((state) => this.state.set(state));

    effect(() => {
      if (this.context.selectedCustomerId() !== null) {
        untracked(() => this.accountStore.refresh());
      }
    });
  }

  protected reload(): void {
    this.reloads.next();
  }

  protected openRefundDialog(): void {
    if (this.canRefund() || this.hasOwnPendingRefund()) {
      this.refundDialogOpen.set(true);
    }
  }
}
