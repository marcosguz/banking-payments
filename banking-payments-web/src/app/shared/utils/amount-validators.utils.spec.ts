import { FormControl } from '@angular/forms';
import { amountErrorMessage, amountValidator, maxAmountValidator } from './amount-validators.utils';
import { Money, toMoney } from './money.utils';

describe('amount validators', () => {
  it('flags invalid amounts with their reason', () => {
    expect(amountValidator(new FormControl('10.001'))).toEqual({ amount: 'precision' });
    expect(amountValidator(new FormControl('25.00'))).toBeNull();
  });

  it('accepts an amount equal to the limit and rejects one above it', () => {
    const validator = maxAmountValidator(() => toMoney('100.00'));

    expect(validator(new FormControl('100.00'))).toBeNull();
    expect(validator(new FormControl('100.01'))).toEqual({ exceedsLimit: true });
  });

  it('keeps the form invalid while the limit is unknown', () => {
    const validator = maxAmountValidator((): Money | null => null);

    expect(validator(new FormControl('1.00'))).toEqual({ unknownLimit: true });
  });

  it('maps errors to Spanish messages', () => {
    expect(amountErrorMessage({ amount: 'non-positive' }, 'excede', 'desconocido')).toBe(
      'El importe debe ser mayor que cero.',
    );
    expect(amountErrorMessage({ exceedsLimit: true }, 'excede', 'desconocido')).toBe('excede');
    expect(amountErrorMessage(null, 'excede', 'desconocido')).toBeNull();
  });
});
