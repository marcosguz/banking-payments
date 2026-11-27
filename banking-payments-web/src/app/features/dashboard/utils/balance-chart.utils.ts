import { Movement } from '../../../core/models/banking.model';
import { Money, MoneyDecimal, sumMoney } from '../../../shared/utils/money.utils';
import { BalancePoint, BalanceSummary } from '../models/balance-chart.model';

export function buildBalanceSummary(movements: readonly Movement[], currentBalance: Money): BalanceSummary {
  const chronological = [...movements].reverse();

  const firstMovement = chronological[0];
  const lastMovement = chronological.at(-1);

  const openingBalance = firstMovement?.previousBalance ?? currentBalance;

  const closingBalance = lastMovement?.currentBalance ?? currentBalance;

  const totalDebited = sumMoney(
    chronological.filter((movement) => movement.type === 'PAYMENT').map((movement) => movement.amount),
  );

  const totalRefunded = sumMoney(
    chronological.filter((movement) => movement.type === 'REFUND').map((movement) => movement.amount),
  );

  const points: readonly BalancePoint[] = [
    {
      id: 'initial',
      movementId: null,
      type: 'INITIAL',
      balance: openingBalance,
      date: null,
    },
    ...chronological.map((movement): BalancePoint => ({
      id: movement.movementId,
      movementId: movement.movementId,
      type: movement.type === 'PAYMENT' ? 'PAYMENT' : 'REFUND',
      balance: movement.currentBalance,
      date: movement.movementDate,
    })),
  ];

  return {
    openingBalance,
    closingBalance,
    totalDebited,
    totalRefunded,
    netImpact: totalRefunded.minus(totalDebited),
    points,
    movementCount: chronological.length,
  };
}

export function calculateBalanceRange(points: readonly BalancePoint[]): { readonly min: Money; readonly max: Money } {
  if (points.length === 0) {
    return {
      min: new MoneyDecimal(0),
      max: new MoneyDecimal(1),
    };
  }

  let min = points[0].balance;
  let max = points[0].balance;

  for (const point of points) {
    if (point.balance.lt(min)) {
      min = point.balance;
    }

    if (point.balance.gt(max)) {
      max = point.balance;
    }
  }

  const range = max.minus(min);

  const padding = range.isZero() ? max.abs().times('0.05').plus(1) : range.times('0.15');

  return {
    min: min.minus(padding),
    max: max.plus(padding),
  };
}
