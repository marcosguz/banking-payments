import { effect, inject, Injectable, untracked } from '@angular/core';
import { Refund, RefundRequest } from '../../../core/models/banking.model';
import { EntityId } from '../../../core/models/entity-id.model';
import { OperationType } from '../../../core/models/operation-type.enum';
import { CustomerContextService } from '../../../core/services/customer-context.service';
import { FinancialOperation, FinancialOperationEvent } from '../../../core/services/financial-operation';
import { IdempotencyService } from '../../../core/services/idempotency.service';
import { AccountStore } from '../../accounts/services/account.store';
import { NotificationService } from '../../../core/services/notification.service';
import { formatMoney } from '../../../shared/utils/money.utils';
import { RefundApiService, refundsPath } from './refund-api.service';

@Injectable({ providedIn: 'root' })
export class RefundFlowService {
  private readonly refundApi = inject(RefundApiService);
  private readonly accountStore = inject(AccountStore);
  private readonly context = inject(CustomerContextService);
  private readonly notifications = inject(NotificationService);

  readonly operation = new FinancialOperation<Refund>(
    inject(IdempotencyService),
    (pending) => this.refundApi.createRefund(pending),
    (event) => this.notifyOutcome(event),
  );

  constructor() {
    effect(() => {
      this.context.selectedCustomerId();
      untracked(() => this.operation.reset());
    });
    effect(() => {
      if (this.operation.status() === 'succeeded') {
        untracked(() => this.accountStore.refresh());
      }
    });
  }

  submit(paymentId: EntityId, request: RefundRequest): void {
    this.operation.submit(
      OperationType.Refund,
      request.customerId,
      refundsPath(paymentId),
      this.refundApi.serializeRefundRequest(request),
    );
  }

  operationPaymentId(): EntityId | null {
    const path = this.operation.operation()?.path ?? '';
    return /^\/payments\/([1-9]\d*)\/refunds$/.exec(path)?.[1] ?? null;
  }

  private notifyOutcome(event: FinancialOperationEvent<Refund>): void {
    const customerId = event.operation.customerId;

    switch (event.status) {
      case 'succeeded': {
        const refund = event.result.data;

        this.notifications.success(
          'Devolución confirmada',
          `${formatMoney(refund.amount)} acreditados en su cuenta.`,
          customerId,
        );

        break;
      }

      case 'uncertain':
        this.notifications.warning(
          'Resultado incierto',
          'No se pudo confirmar la devolución. Reintente con la misma solicitud.',
          customerId,
        );
        break;

      case 'rejected':
        this.notifications.error('Devolución rechazada', event.error, customerId);
        break;
    }
  }
}
