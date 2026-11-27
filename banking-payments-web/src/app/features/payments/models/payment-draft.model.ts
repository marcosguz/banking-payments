import { PaymentRequest } from '../../../core/models/banking.model';
import { Money } from '../../../shared/utils/money.utils';

/** Validated payment request plus the confirmed data shown in the confirmation step. */
export interface PaymentDraft {
  readonly request: PaymentRequest;
  readonly customerName: string;
  readonly accountNumber: string;
  readonly merchantName: string;
  readonly availableBalance: Money;
  /** Estimate only; the backend confirms the real balance. */
  readonly estimatedBalance: Money;
}
