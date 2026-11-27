import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';
import { AmountError, isGreaterThan, Money, parseAmountInput } from './money.utils';

export const AMOUNT_ERROR_KEY = 'amount';
export const EXCEEDS_LIMIT_ERROR_KEY = 'exceedsLimit';
export const UNKNOWN_LIMIT_ERROR_KEY = 'unknownLimit';

const AMOUNT_MESSAGES: Readonly<Record<AmountError, string>> = {
  required: 'Ingrese un importe.',
  format: 'Use solo dígitos y punto como separador decimal, por ejemplo 150.50.',
  'non-positive': 'El importe debe ser mayor que cero.',
  precision: 'El importe admite como máximo dos decimales; no se redondea.',
  'integer-digits': 'El importe admite como máximo 17 dígitos enteros.',
};

export const amountValidator: ValidatorFn = (control: AbstractControl<string | null>): ValidationErrors | null => {
  const result = parseAmountInput(control.value);
  return result.valid ? null : { [AMOUNT_ERROR_KEY]: result.error };
};

export function maxAmountValidator(limit: () => Money | null): ValidatorFn {
  return (control: AbstractControl<string | null>): ValidationErrors | null => {
    const result = parseAmountInput(control.value);
    if (!result.valid) {
      return null;
    }
    const max = limit();
    if (max === null) {
      return { [UNKNOWN_LIMIT_ERROR_KEY]: true };
    }
    return isGreaterThan(result.value, max) ? { [EXCEEDS_LIMIT_ERROR_KEY]: true } : null;
  };
}

export function amountErrorMessage(
  errors: ValidationErrors | null,
  exceedsMessage: string,
  unknownMessage: string,
): string | null {
  if (errors === null) {
    return null;
  }
  const amountError = errors[AMOUNT_ERROR_KEY] as AmountError | undefined;
  if (amountError !== undefined) {
    return AMOUNT_MESSAGES[amountError];
  }
  if (errors[EXCEEDS_LIMIT_ERROR_KEY]) {
    return exceedsMessage;
  }
  if (errors[UNKNOWN_LIMIT_ERROR_KEY]) {
    return unknownMessage;
  }
  return null;
}
