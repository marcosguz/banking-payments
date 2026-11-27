import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { SelectModule } from 'primeng/select';
import { SkeletonModule } from 'primeng/skeleton';
import { catchError, map, of, startWith } from 'rxjs';
import { ApiError } from '../../../../core/models/api-error.model';
import { Merchant } from '../../../../core/models/banking.model';
import { EntityId } from '../../../../core/models/entity-id.model';
import { errorState, LoadState, loadingState, successState } from '../../../../core/models/load-state.model';
import { OperationType } from '../../../../core/models/operation-type.enum';
import { CustomerContextService } from '../../../../core/services/customer-context.service';
import { toUserMessage, uncertainOutcomeMessage } from '../../../../core/services/error-message.mapper';
import { IdempotencyService } from '../../../../core/services/idempotency.service';
import { EmptyStateComponent } from '../../../../shared/components/empty-state/empty-state.component';
import { ErrorStateComponent } from '../../../../shared/components/error-state/error-state.component';
import { TransactionReceiptComponent } from '../../../../shared/components/transaction-receipt/transaction-receipt.component';
import { TransactionReceipt } from '../../../../shared/components/transaction-receipt/transaction-receipt.model';
import { maskAccountNumber, MaskedAccountPipe } from '../../../../shared/pipes/masked-account.pipe';
import { MoneyPipe } from '../../../../shared/pipes/money.pipe';
import {
  amountErrorMessage,
  amountValidator,
  maxAmountValidator,
} from '../../../../shared/utils/amount-validators.utils';
import { toEntityId } from '../../../../shared/utils/entity-id.utils';
import { Money, parseAmountInput } from '../../../../shared/utils/money.utils';
import { AccountStore } from '../../../accounts/services/account.store';
import { PaymentDraft } from '../../models/payment-draft.model';
import { MerchantApiService } from '../../services/merchant-api.service';
import { PaymentFlowService } from '../../services/payment-flow.service';

type Step = 'form' | 'confirm' | 'result';

interface SelectOption {
  readonly label: string;
  readonly value: EntityId;
}

@Component({
  selector: 'bp-payment-new-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    ButtonModule,
    InputTextModule,
    MessageModule,
    ProgressSpinnerModule,
    SelectModule,
    SkeletonModule,
    MoneyPipe,
    MaskedAccountPipe,
    EmptyStateComponent,
    ErrorStateComponent,
    TransactionReceiptComponent,
  ],
  templateUrl: './payment-new-page.component.html',
  styleUrl: './payment-new-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PaymentNewPageComponent {
  private readonly merchantApi = inject(MerchantApiService);
  protected readonly context = inject(CustomerContextService);
  protected readonly accountStore = inject(AccountStore);
  private readonly idempotency = inject(IdempotencyService);

  protected readonly flow = inject(PaymentFlowService);
  protected readonly operation = this.flow.operation;

  protected readonly otherOperationPending = computed(() => this.idempotency.hasPending() && !this.operation.locked());

  readonly accountId = input<string | undefined>(undefined);

  protected readonly form = new FormGroup({
    accountId: new FormControl<EntityId | null>(null, {
      validators: [Validators.required],
    }),
    merchantId: new FormControl<EntityId | null>(null, {
      validators: [Validators.required],
    }),
    amount: new FormControl<string>('', {
      nonNullable: true,
      validators: [amountValidator],
    }),
  });

  private readonly formValue = toSignal(this.form.valueChanges.pipe(map(() => this.form.getRawValue())), {
    initialValue: this.form.getRawValue(),
  });
  private readonly editingStep = signal<'form' | 'confirm'>('form');
  protected readonly merchants = signal<LoadState<readonly Merchant[]>>(loadingState());

  protected readonly step = computed<Step>(() => {
    const status = this.operation.status();
    if (status === 'succeeded') {
      return 'result';
    }
    return status === 'idle' ? this.editingStep() : 'confirm';
  });
  protected readonly accountOptions = computed<SelectOption[]>(() =>
    this.accountStore.accounts().map((account) => ({
      label: `${maskAccountNumber(account.accountNumber)} · disponible confirmado`,
      value: account.accountId,
    })),
  );
  protected readonly merchantOptions = computed<SelectOption[]>(() =>
    (this.merchants().data ?? []).map((merchant) => ({ label: merchant.name, value: merchant.merchantId })),
  );
  protected readonly selectedAccount = computed(() => this.accountStore.findAccount(this.formValue().accountId));
  protected readonly estimatedBalance = computed(() => {
    const account = this.selectedAccount();
    const amount = parseAmountInput(this.formValue().amount);
    return account !== null && amount.valid ? account.balance.minus(amount.value) : null;
  });
  protected readonly amountError = computed(() => {
    this.formValue();
    const control = this.form.controls.amount;
    return control.touched || control.dirty
      ? amountErrorMessage(
          control.errors,
          'El importe supera el saldo disponible de la cuenta.',
          'Seleccione una cuenta con saldo conocido para validar el importe.',
        )
      : null;
  });
  protected readonly rejectionMessage = computed(() => {
    const error = this.operation.error();
    return error !== null && this.operation.status() === 'rejected' ? toUserMessage(error) : null;
  });
  protected readonly uncertainMessage = computed(() => {
    const error = this.operation.error();
    return error !== null && this.operation.status() === 'uncertain' ? uncertainOutcomeMessage(error) : null;
  });
  protected readonly receipt = computed<TransactionReceipt | null>(() => {
    const result = this.operation.result();
    if (result === null) {
      return null;
    }
    const payment = result.data;
    return {
      type: OperationType.Payment,
      operationId: payment.paymentId,
      paymentId: payment.paymentId,
      customerName: this.flow.draft()?.customerName ?? this.context.selectedCustomer()?.name ?? '—',
      amount: payment.amount,
      currency: payment.currency,
      accountNumber:
        this.flow.draft()?.accountNumber ?? this.accountStore.findAccount(payment.accountId)?.accountNumber ?? null,
      operationDate: payment.paymentDate,
      reference: result.header.uuid,
      merchantName: payment.merchantName,
      status: payment.status,
    };
  });
  protected readonly confirmedAccount = computed(() => {
    const result = this.operation.result();
    return result !== null ? this.accountStore.findAccount(result.data.accountId) : null;
  });

  protected readonly pendingDraft = computed(() => {
    this.formValue();
    return this.editingStep() === 'confirm' ? this.buildDraft() : null;
  });

  constructor() {
    this.form.controls.amount.addValidators(
      maxAmountValidator((): Money | null => this.availableBalanceOf(this.form.controls.accountId.value)),
    );

    this.form.controls.amount.updateValueAndValidity();

    this.loadMerchants();
    effect(() => {
      if (this.context.selectedCustomerId() !== null) {
        untracked(() => this.accountStore.refresh());
      }
    });
    effect(() => {
      this.accountStore.accounts();
      untracked(() => this.form.controls.amount.updateValueAndValidity());
    });
    effect(() => {
      const preselected = toEntityId(this.accountId());
      const account = this.accountStore.findAccount(preselected);
      untracked(() => {
        if (account !== null && this.form.controls.accountId.value === null) {
          this.form.controls.accountId.setValue(account.accountId);
        }
      });
    });
    this.form.controls.accountId.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.form.controls.amount.updateValueAndValidity());
  }

  protected continueToConfirmation(): void {
    if (this.otherOperationPending()) {
      return;
    }

    this.form.markAllAsTouched();
    const draft = this.buildDraft();

    if (draft !== null) {
      this.editingStep.set('confirm');
    }
  }

  protected backToForm(): void {
    if (this.operation.locked()) {
      return;
    }
    this.flow.reset();
    this.editingStep.set('form');
  }

  protected confirmPayment(): void {
    if (this.otherOperationPending()) {
      return;
    }

    const draft = this.flow.draft() ?? this.buildDraft();

    if (draft !== null) {
      this.flow.submit(draft);
    }
  }

  protected retry(): void {
    this.operation.retry();
  }

  protected newPayment(): void {
    this.flow.reset();
    this.form.reset({ accountId: null, merchantId: null, amount: '' });
    this.editingStep.set('form');
  }

  protected loadMerchants(): void {
    this.merchants.set(loadingState(this.merchants().data));
    this.merchantApi
      .getMerchants()
      .pipe(
        map((merchants) => successState(merchants)),
        catchError((error: ApiError) => of(errorState<readonly Merchant[]>(error))),
        startWith(loadingState<readonly Merchant[]>()),
      )
      .subscribe((state) => this.merchants.set(state));
  }

  private buildDraft(): PaymentDraft | null {
    const { accountId, merchantId, amount } = this.form.getRawValue();
    const customer = this.context.selectedCustomer();
    const account = this.accountStore.findAccount(accountId);
    const merchant = (this.merchants().data ?? []).find((candidate) => candidate.merchantId === merchantId);
    const parsed = parseAmountInput(amount);
    if (this.form.invalid || customer === null || account === null || merchant === undefined || !parsed.valid) {
      return null;
    }
    return {
      request: {
        customerId: customer.customerId,
        accountId: account.accountId,
        merchantId: merchant.merchantId,
        amount: parsed.value,
      },
      customerName: customer.name,
      accountNumber: account.accountNumber,
      merchantName: merchant.name,
      availableBalance: account.balance,
      estimatedBalance: account.balance.minus(parsed.value),
    };
  }

  private availableBalanceOf(accountId: EntityId | null): Money | null {
    return this.accountStore.findAccount(accountId)?.balance ?? null;
  }
}
