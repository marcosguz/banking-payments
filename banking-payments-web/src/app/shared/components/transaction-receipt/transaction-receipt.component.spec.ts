import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { textOf } from '../../../../testing/dom-testing';
import { OperationType } from '../../../core/models/operation-type.enum';
import { PaymentStatus } from '../../../core/models/payment-status.enum';
import { toMoney } from '../../utils/money.utils';
import { TransactionReceiptComponent } from './transaction-receipt.component';
import { TransactionReceipt } from './transaction-receipt.model';

describe('TransactionReceiptComponent', () => {
  const receipt: TransactionReceipt = {
    type: OperationType.Payment,
    operationId: '7',
    paymentId: '7',
    customerName: 'James Wilson',
    amount: toMoney('150.00'),
    currency: 'USD',
    accountNumber: '1000000001',
    operationDate: '2026-11-26T23:30:00Z',
    reference: '550e8400-e29b-41d4-a716-446655440000',
    merchantName: 'Supermarket',
    status: PaymentStatus.Completed,
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [TransactionReceiptComponent],
      providers: [provideZonelessChangeDetection(), provideRouter([])],
    });
  });

  it('shows the confirmed operation data and the backend reference', async () => {
    const fixture = TestBed.createComponent(TransactionReceiptComponent);
    fixture.componentRef.setInput('receipt', receipt);
    await fixture.whenStable();

    const text = textOf(fixture);
    expect(text).toContain('Pago realizado');
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('.receipt__row dt')?.textContent?.trim()).toBe('Número de pago');
    expect(element.querySelector('[data-testid="receipt-operation-id"]')?.textContent?.trim()).toBe('7');
    expect(text).toContain('USD 150,00');
    expect(text).toContain('•••• 0001');
    expect(text).not.toContain('1000000001');
    expect(text).toContain('Supermarket');
    expect(text).toContain('Completado');
    expect(text).toContain('550e8400-e29b-41d4-a716-446655440000');
    expect(text).toContain('Ver detalle del pago');
  });

  it('adapts the labels for refunds and can hide the payment link', async () => {
    const fixture = TestBed.createComponent(TransactionReceiptComponent);
    fixture.componentRef.setInput('receipt', {
      ...receipt,
      type: OperationType.Refund,
      operationId: '3',
      status: null,
    });
    fixture.componentRef.setInput('showPaymentLink', false);
    await fixture.whenStable();

    const text = textOf(fixture);
    expect(text).toContain('Devolución registrada');
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('.receipt__row dt')?.textContent?.trim()).toBe('Número de devolución');
    expect(element.querySelector('[data-testid="receipt-operation-id"]')?.textContent?.trim()).toBe('3');
    expect(text).not.toContain('Ver detalle del pago');
  });
});
