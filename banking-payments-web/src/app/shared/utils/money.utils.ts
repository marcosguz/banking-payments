import Decimal from 'decimal.js';

export const MoneyDecimal = Decimal.clone({
  precision: 50,
  rounding: Decimal.ROUND_HALF_EVEN,
  toExpNeg: -50,
  toExpPos: 50,
});

export type Money = Decimal;

export const MAX_INTEGER_DIGITS = 17;
export const MAX_FRACTION_DIGITS = 2;

export type AmountError = 'required' | 'format' | 'non-positive' | 'precision' | 'integer-digits';

export type AmountParseResult =
  | { readonly valid: true; readonly value: Money; readonly normalized: string }
  | { readonly valid: false; readonly error: AmountError };

const DECIMAL_LEXEME = /^-?(\d+)(?:\.(\d+))?$/;

export function parseAmountInput(raw: string | null | undefined): AmountParseResult {
  const text = (raw ?? '').trim();
  if (text === '') {
    return { valid: false, error: 'required' };
  }
  const match = DECIMAL_LEXEME.exec(text);
  if (!match) {
    return { valid: false, error: 'format' };
  }
  const integerPart = match[1];
  const fractionPart = match[2] ?? '';
  if (integerPart.length > 1 && integerPart.startsWith('0')) {
    return { valid: false, error: 'format' };
  }
  const value = new MoneyDecimal(text);
  if (value.lte(0)) {
    return { valid: false, error: 'non-positive' };
  }
  if (fractionPart.length > MAX_FRACTION_DIGITS) {
    return { valid: false, error: 'precision' };
  }
  if (integerPart.length > MAX_INTEGER_DIGITS) {
    return { valid: false, error: 'integer-digits' };
  }
  return { valid: true, value, normalized: value.toFixed(MAX_FRACTION_DIGITS) };
}

export function toMoney(value: string | Money): Money {
  return new MoneyDecimal(value);
}

export function sumMoney(values: readonly Money[]): Money {
  return values.reduce<Money>((total, value) => total.plus(value), new MoneyDecimal(0));
}

export function subtractMoney(minuend: Money, subtrahend: Money): Money {
  return minuend.minus(subtrahend);
}

export function isGreaterThan(left: Money, right: Money): boolean {
  return left.gt(right);
}

export function isZero(value: Money): boolean {
  return value.isZero();
}

export function toRequestAmount(value: Money): string {
  return value.toFixed(MAX_FRACTION_DIGITS);
}

export function formatMoney(value: Money, currency = 'USD'): string {
  const fixed = value.abs().toFixed(MAX_FRACTION_DIGITS);
  const [integerPart, fractionPart] = fixed.split('.');
  const grouped = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const sign = value.isNegative() && !value.isZero() ? '-' : '';
  return `${sign}${currency} ${grouped},${fractionPart}`;
}
