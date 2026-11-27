import { Pipe, PipeTransform } from '@angular/core';
import { formatMoney, Money } from '../utils/money.utils';

export type MoneyDirection = 'debit' | 'credit';

@Pipe({ name: 'money' })
export class MoneyPipe implements PipeTransform {
  transform(value: Money | null | undefined, direction?: MoneyDirection): string {
    if (value === null || value === undefined) {
      return '—';
    }
    const formatted = formatMoney(value.abs());
    if (direction === 'debit') {
      return `- ${formatted}`;
    }
    if (direction === 'credit') {
      return `+ ${formatted}`;
    }
    return formatMoney(value);
  }
}
