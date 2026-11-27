/** Financial operations protected by an idempotency key. */
export enum OperationType {
  Payment = 'PAYMENT',
  Refund = 'REFUND',
}
