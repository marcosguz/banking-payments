import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  model,
  output,
  signal,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { RadioButtonModule } from 'primeng/radiobutton';
import { map } from 'rxjs';
import { PaymentDetail } from '../../../../core/models/banking.model';
import { OperationType } from '../../../../core/models/operation-type.enum';
import { CustomerContextService } from '../../../../core/services/customer-context.service';
import { toUserMessage, uncertainOutcomeMessage } from '../../../../core/services/error-message.mapper';
import { TransactionReceiptComponent } from '../../../../shared/components/transaction-receipt/transaction-receipt.component';
import { TransactionReceipt } from '../../../../shared/components/transaction-receipt/transaction-receipt.model';
import { MoneyPipe } from '../../../../shared/pipes/money.pipe';
import {
  amountErrorMessage,
  amountValidator,
  maxAmountValidator,
} from '../../../../shared/utils/amount-validators.utils';
import { parseApiJson } from '../../../../shared/utils/json-codec.utils';
import { Money, MoneyDecimal, parseAmountInput, toRequestAmount } from '../../../../shared/utils/money.utils';
import { RefundFlowService } from '../../services/refund-flow.service';
import { IdempotencyService } from '../../../../core/services/idempotency.service';

type RefundMode = 'TOTAL' | 'PARTIAL';

interface RefundDraft {
  readonly amount: Money;
  readonly remainingAfter: Money;
}

@Component({
  selector: 'bp-refund-dialog',
  imports: [
    ReactiveFormsModule,
    ButtonModule,
    DialogModule,
    InputTextModule,
    MessageModule,
    ProgressSpinnerModule,
    RadioButtonModule,
    MoneyPipe,
    TransactionReceiptComponent,
  ],
  templateUrl: './refund-dialog.component.html',
  styleUrl: './refund-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RefundDialogComponent {
  private readonly context = inject(CustomerContextService);
  private readonly idempotency = inject(IdempotencyService);
  protected readonly flow = inject(RefundFlowService);
  protected readonly operation = this.flow.operation;

  readonly payment = input.required<PaymentDetail>();
  readonly accountNumber = input<string | null>(null);
  readonly visible = model(false);
  readonly refundConfirmed = output<void>();
  readonly staleDetected = output<void>();

  protected readonly form = new FormGroup({
    mode: new FormControl<RefundMode>('TOTAL', { nonNullable: true }),
    amount: new FormControl<string>('', {
      nonNullable: true,
      validators: [amountValidator, maxAmountValidator(() => this.payment().refundableAmount)],
    }),
  });

  private readonly formValue = toSignal(this.form.valueChanges.pipe(map(() => this.form.getRawValue())), {
    initialValue: this.form.getRawValue(),
  });
  private readonly mode = toSignal(this.form.controls.mode.valueChanges, {
    initialValue: this.form.controls.mode.value,
  });
  private readonly confirming = signal(false);
  private notifiedResultKey: string | null = null;

  protected readonly ownsOperation = computed(() => {
    const paymentId = this.flow.operationPaymentId();
    return paymentId === null || paymentId === this.payment().paymentId;
  });
  protected readonly ownOperationPending = computed(() => this.operation.locked() && this.ownsOperation());

  protected readonly otherOperationPending = computed(
    () => this.idempotency.hasPending() && !this.ownOperationPending(),
  );

  protected readonly view = computed<'form' | 'confirm' | 'result'>(() => {
    if (!this.ownsOperation()) {
      return 'form';
    }
    const status = this.operation.status();
    if (status === 'succeeded') {
      return 'result';
    }
    return status === 'idle' && !this.confirming() ? 'form' : 'confirm';
  });

  protected readonly pendingAmount = computed<Money | null>(() => {
    const pending = this.operation.operation();

    if (!this.ownOperationPending() || pending === null) {
      return null;
    }

    const payload = parseApiJson(pending.body);

    if (
      typeof payload !== 'object' ||
      payload === null ||
      !('amount' in payload) ||
      !(payload.amount instanceof MoneyDecimal)
    ) {
      return null;
    }

    return payload.amount;
  });

  protected readonly draft = computed<RefundDraft | null>(() => {
    this.formValue();
    const parsed = parseAmountInput(this.form.controls.amount.value);
    if (!parsed.valid || this.form.invalid) {
      return null;
    }
    return { amount: parsed.value, remainingAfter: this.payment().refundableAmount.minus(parsed.value) };
  });
  protected readonly amountError = computed(() => {
    this.formValue();
    const control = this.form.controls.amount;
    return control.touched || control.dirty
      ? amountErrorMessage(
          control.errors,
          'El importe supera el remanente devolvible del pago.',
          'No se conoce el remanente devolvible del pago.',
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
    if (result === null || !this.ownsOperation()) {
      return null;
    }
    const payment = this.payment();
    return {
      type: OperationType.Refund,
      operationId: result.data.refundId,
      paymentId: result.data.paymentId,
      customerName: this.context.selectedCustomer()?.name ?? '—',
      amount: result.data.amount,
      currency: payment.currency,
      accountNumber: this.accountNumber(),
      operationDate: result.data.refundDate,
      reference: result.header.uuid,
      merchantName: payment.merchantName,
      status: null,
    };
  });

  constructor() {
    effect(() => {
      const mode = this.mode();
      const refundable = this.payment().refundableAmount;
      untracked(() => this.applyMode(mode, refundable));
    });
    effect(() => {
      const result = this.operation.result();
      if (result !== null && this.ownsOperation() && this.notifiedResultKey !== result.header.uuid) {
        this.notifiedResultKey = result.header.uuid;
        untracked(() => this.refundConfirmed.emit());
      }
    });
    effect(() => {
      const kind = this.operation.error()?.kind;
      if (this.operation.status() === 'rejected' && (kind === 'business-rule' || kind === 'not-found')) {
        untracked(() => this.staleDetected.emit());
      }
    });
  }

  protected continueToConfirmation(): void {
    if (this.idempotency.hasPending()) {
      return;
    }

    this.form.markAllAsTouched();

    if (this.draft() !== null) {
      this.confirming.set(true);
    }
  }

  protected backToForm(): void {
    if (this.operation.locked()) {
      return;
    }
    this.operation.reset();
    this.confirming.set(false);
  }

  protected confirmRefund(): void {
    if (this.idempotency.hasPending()) {
      return;
    }

    const draft = this.draft();
    const customerId = this.context.selectedCustomerId();

    if (draft === null || customerId === null) {
      return;
    }

    this.flow.submit(this.payment().paymentId, {
      customerId,
      amount: draft.amount,
    });
  }

  protected retry(): void {
    if (this.ownOperationPending()) {
      this.operation.retry();
    }
  }

  protected onHide(): void {
    if (!this.operation.locked()) {
      this.operation.reset();
      this.confirming.set(false);
      this.form.reset({ mode: 'TOTAL', amount: '' });
    }
  }

  private applyMode(mode: RefundMode, refundable: Money): void {
    const amount = this.form.controls.amount;
    if (mode === 'TOTAL') {
      amount.setValue(toRequestAmount(refundable), { emitEvent: false });
      amount.disable({ emitEvent: false });
    } else {
      amount.enable({ emitEvent: false });
    }
    amount.updateValueAndValidity();
  }
}
