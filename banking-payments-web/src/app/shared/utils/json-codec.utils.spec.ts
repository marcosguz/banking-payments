import Decimal from 'decimal.js';
import { JsonCodecError, jsonNumber, parseApiJson, stringifyApiJson } from './json-codec.utils';

describe('json codec', () => {
  it('decodes monetary fields as exact decimals', () => {
    // Arrange
    const text = '{"amount":99999999999999999.99,"balance":0.10,"currentBalance":5000.00}';

    // Act
    const parsed = parseApiJson(text) as Record<string, Decimal>;

    // Assert
    expect(parsed['amount'].toFixed(2)).toBe('99999999999999999.99');
    expect(parsed['balance'].plus(new Decimal('0.20')).toFixed(2)).toBe('0.30');
    expect(parsed['currentBalance'].toFixed(2)).toBe('5000.00');
  });

  it('keeps identifiers beyond the safe integer range as exact strings', () => {
    const parsed = parseApiJson('{"paymentId":9223372036854775807,"refundId":null}') as Record<string, unknown>;

    expect(parsed['paymentId']).toBe('9223372036854775807');
    expect(parsed['refundId']).toBeNull();
  });

  it('decodes pagination counters as numbers', () => {
    const parsed = parseApiJson('{"page":2,"size":20,"totalElements":41,"totalPages":3}') as Record<string, unknown>;

    expect(parsed).toEqual({ page: 2, size: 20, totalElements: 41, totalPages: 3 });
  });

  it('serializes amounts and identifiers as raw JSON numbers', () => {
    const body = stringifyApiJson({
      customerId: jsonNumber('9223372036854775807'),
      amount: jsonNumber('99999999999999999.99'),
    });

    expect(body).toBe('{"customerId":9223372036854775807,"amount":99999999999999999.99}');
  });

  it('round-trips the maximum amount without alteration', () => {
    const parsed = parseApiJson('{"amount":99999999999999999.99}') as Record<string, Decimal>;

    const body = stringifyApiJson({ amount: jsonNumber(parsed['amount'].toFixed(2)) });

    expect(body).toBe('{"amount":99999999999999999.99}');
  });

  it('reports invalid JSON with a controlled error', () => {
    expect(() => parseApiJson('<html>Bad gateway</html>')).toThrow(JsonCodecError);
  });
});
