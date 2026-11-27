import { formatMoney, parseAmountInput, subtractMoney, sumMoney, toMoney, toRequestAmount } from './money.utils';

describe('money utils', () => {
  it('adds 0.10 and 0.20 exactly', () => {
    // Arrange
    const values = [toMoney('0.10'), toMoney('0.20')];

    // Act
    const total = sumMoney(values);

    // Assert
    expect(total.toFixed(2)).toBe('0.30');
    expect(total.eq(toMoney('0.30'))).toBe(true);
  });

  it('preserves the maximum individual amount', () => {
    const result = parseAmountInput('99999999999999999.99');

    expect(result.valid).toBe(true);
    if (result.valid) {
      expect(result.normalized).toBe('99999999999999999.99');
      expect(toRequestAmount(result.value)).toBe('99999999999999999.99');
    }
  });

  it('sums many maximum balances without losing precision', () => {
    const balances = Array.from({ length: 1000 }, () => toMoney('99999999999999999.99'));

    expect(sumMoney(balances).toFixed(2)).toBe('99999999999999999990.00');
  });

  it.each([
    ['', 'required'],
    ['   ', 'required'],
    ['abc', 'format'],
    ['1,50', 'format'],
    ['1e3', 'format'],
    ['007', 'format'],
    ['NaN', 'format'],
    ['Infinity', 'format'],
    ['0', 'non-positive'],
    ['0.00', 'non-positive'],
    ['-5', 'non-positive'],
    ['10.001', 'precision'],
    ['123456789012345678', 'integer-digits'],
  ])('rejects "%s" as %s without rounding', (input, error) => {
    const result = parseAmountInput(input);

    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.error).toBe(error);
    }
  });

  it.each([
    ['150', '150.00'],
    ['150.5', '150.50'],
    ['0.01', '0.01'],
  ])('accepts "%s" and normalizes it to %s without changing its value', (input, normalized) => {
    const result = parseAmountInput(input);

    expect(result.valid).toBe(true);
    if (result.valid) {
      expect(result.normalized).toBe(normalized);
    }
  });

  it('subtracts exactly and allows using the whole balance', () => {
    expect(subtractMoney(toMoney('100.00'), toMoney('100.00')).isZero()).toBe(true);
    expect(subtractMoney(toMoney('100.00'), toMoney('0.30')).toFixed(2)).toBe('99.70');
  });

  it('formats USD amounts with two decimals for large values', () => {
    expect(formatMoney(toMoney('99999999999999999.99'))).toBe('USD 99.999.999.999.999.999,99');
    expect(formatMoney(toMoney('5000'))).toBe('USD 5.000,00');
    expect(formatMoney(toMoney('0'))).toBe('USD 0,00');
    expect(formatMoney(toMoney('-12.5'))).toBe('-USD 12,50');
  });
});
