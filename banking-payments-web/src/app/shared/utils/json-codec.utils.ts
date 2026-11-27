import { isLosslessNumber, LosslessNumber, parse, stringify } from 'lossless-json';
import { toMoney } from './money.utils';

const MONEY_FIELDS: ReadonlySet<string> = new Set([
  'amount',
  'balance',
  'refundedAmount',
  'refundableAmount',
  'previousBalance',
  'currentBalance',
]);

const COUNT_FIELDS: ReadonlySet<string> = new Set(['page', 'size', 'totalElements', 'totalPages']);

export class JsonCodecError extends Error {}

export function parseApiJson(text: string): unknown {
  try {
    return parse(text, (key, value) => reviveNumber(key, value));
  } catch (error) {
    throw new JsonCodecError(error instanceof Error ? error.message : 'Invalid JSON');
  }
}

export function stringifyApiJson(body: Record<string, unknown>): string {
  const json = stringify(body);
  if (json === undefined) {
    throw new JsonCodecError('Request body cannot be serialized');
  }
  return json;
}

export function jsonNumber(lexeme: string): LosslessNumber {
  return new LosslessNumber(lexeme);
}

function reviveNumber(key: string, value: unknown): unknown {
  if (!isLosslessNumber(value)) {
    return value;
  }
  if (MONEY_FIELDS.has(key)) {
    return toMoney(value.value);
  }
  if (COUNT_FIELDS.has(key)) {
    return value.valueOf();
  }
  return value.value;
}
