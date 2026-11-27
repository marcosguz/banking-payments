import { Pipe, PipeTransform } from '@angular/core';

@Pipe({ name: 'maskedAccount' })
export class MaskedAccountPipe implements PipeTransform {
  transform(accountNumber: string | null | undefined): string {
    return maskAccountNumber(accountNumber);
  }
}

export function maskAccountNumber(accountNumber: string | null | undefined): string {
  if (!accountNumber) {
    return '—';
  }
  return `•••• ${accountNumber.slice(-4)}`;
}
