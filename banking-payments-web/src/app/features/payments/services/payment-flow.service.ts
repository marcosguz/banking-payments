import { effect, inject, Injectable, signal, untracked } from '@angular/core';
import { Payment } from '../../../core/models/banking.model';
import { OperationType } from '../../../core/models/operation-type.enum';
import { CustomerContextService } from '../../../core/services/customer-context.service';
import { FinancialOperation, FinancialOperationEvent } from '../../../core/services/financial-operation';
import { IdempotencyService } from '../../../core/services/idempotency.service';
import { AccountStore } from '../../accounts/services/account.store';
import { PaymentDraft } from '../models/payment-draft.model';
import { NotificationService } from '../../../core/services/notification.service';
import { formatMoney } from '../../../shared/utils/money.utils';
import { PAYMENTS_PATH, PaymentApiService } from './payment-api.service';

@Injectable({ providedIn: 'root' })
export class PaymentFlowService {
  private readonly paymentApi = inject(PaymentApiService);
  private readonly accountStore = inject(AccountStore);
  private readonly context = inject(CustomerContextService);
  private readonly idempotency = inject(IdempotencyService);
  private readonly notifications = inject(NotificationService);
  private readonly currentDraft = signal<PaymentDraft | null>(null);

  readonly draft = this.currentDraft.asReadonly();
  readonly operation = new FinancialOperation<Payment>(
    this.idempotency,
    (pending) => this.paymentApi.createPayment(pending),
    (event) => this.notifyOutcome(event),
  );

  constructor() {
    effect(() => {
      this.context.selectedCustomerId();
      untracked(() => this.reset());
    });
    effect(() => {
      const status = this.operation.status();
      const kind = this.operation.error()?.kind;
      if (status === 'succeeded' || (status === 'rejected' && (kind === 'business-rule' || kind === 'not-found'))) {
        untracked(() => this.accountStore.refresh());
      }
    });
  }

  submit(draft: PaymentDraft): void {
    if (this.operation.locked() || this.idempotency.hasPending()) {
      return;
    }

    this.currentDraft.set(draft);

    this.operation.submit(
      OperationType.Payment,
      draft.request.customerId,
      PAYMENTS_PATH,
      this.paymentApi.serializePaymentRequest(draft.request),
    );
  }

  reset(): void {
    if (!this.operation.locked()) {
      this.operation.reset();
      this.currentDraft.set(null);
    }
  }

  private notifyOutcome(event: FinancialOperationEvent<Payment>): void {
    const customerId = event.operation.customerId;

    switch (event.status) {
      case 'succeeded': {
        const payment = event.result.data;

        this.notifications.success(
          'Pago confirmado',
          `${payment.merchantName} · ${formatMoney(payment.amount, payment.currency)}`,
          customerId,
        );

        break;
      }

      case 'uncertain':
        this.notifications.warning(
          'Resultado incierto',
          'No se pudo confirmar el resultado del pago. Reintente con la misma solicitud.',
          customerId,
        );
        break;

      case 'rejected':
        this.notifications.error('Pago rechazado', event.error, customerId);
        break;
    }
  }
}
