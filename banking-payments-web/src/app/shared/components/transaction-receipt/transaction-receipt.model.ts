import { EntityId } from '../../../core/models/entity-id.model';
import { OperationType } from '../../../core/models/operation-type.enum';
import { PaymentStatus } from '../../../core/models/payment-status.enum';
import { Money } from '../../utils/money.utils';

export interface TransactionReceipt {
  readonly type: OperationType;
  readonly operationId: EntityId;
  readonly paymentId: EntityId;
  readonly customerName: string;
  readonly amount: Money;
  readonly currency: string;
  readonly accountNumber: string | null;
  readonly operationDate: string;
  readonly reference: string;
  readonly merchantName: string | null;
  readonly status: PaymentStatus | null;
}
