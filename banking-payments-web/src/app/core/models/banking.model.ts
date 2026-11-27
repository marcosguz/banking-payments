import { Money } from '../../shared/utils/money.utils';
import { EntityId } from './entity-id.model';
import { MovementType } from './movement-type.enum';
import { PaymentStatus } from './payment-status.enum';

export interface Customer {
  readonly customerId: EntityId;
  readonly name: string;
  readonly identityDocument: string;
}

export interface Account {
  readonly accountId: EntityId;
  readonly customerId: EntityId;
  readonly accountNumber: string;
  readonly balance: Money;
  readonly currency: string;
}

export interface Merchant {
  readonly merchantId: EntityId;
  readonly name: string;
}

export interface PaymentRequest {
  readonly customerId: EntityId;
  readonly accountId: EntityId;
  readonly merchantId: EntityId;
  readonly amount: Money;
}

export interface RefundRequest {
  readonly customerId: EntityId;
  readonly amount: Money;
}

export interface Payment {
  readonly paymentId: EntityId;
  readonly customerId: EntityId;
  readonly accountId: EntityId;
  readonly merchantId: EntityId;
  readonly merchantName: string;
  readonly amount: Money;
  readonly refundedAmount: Money;
  readonly refundableAmount: Money;
  readonly currency: string;
  readonly status: PaymentStatus;
  readonly paymentDate: string;
}

export interface Refund {
  readonly refundId: EntityId;
  readonly paymentId: EntityId;
  readonly amount: Money;
  readonly refundDate: string;
}

export interface PaymentDetail extends Payment {
  readonly refunds: readonly Refund[];
}

export interface Movement {
  readonly movementId: EntityId;
  readonly accountId: EntityId;
  readonly paymentId: EntityId;
  readonly refundId: EntityId | null;
  readonly type: MovementType;
  readonly amount: Money;
  readonly previousBalance: Money;
  readonly currentBalance: Money;
  readonly currency: string;
  readonly movementDate: string;
}
