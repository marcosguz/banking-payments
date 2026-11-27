import { EntityId } from '../../../core/models/entity-id.model';
import { Money } from '../../../shared/utils/money.utils';

export type BalancePointType = 'INITIAL' | 'PAYMENT' | 'REFUND';

export interface BalancePoint {
  readonly id: string;
  readonly movementId: EntityId | null;
  readonly type: BalancePointType;
  readonly balance: Money;
  readonly date: string | null;
}

export interface BalanceSummary {
  readonly openingBalance: Money;
  readonly closingBalance: Money;
  readonly totalDebited: Money;
  readonly totalRefunded: Money;
  readonly netImpact: Money;
  readonly points: readonly BalancePoint[];
  readonly movementCount: number;
}
