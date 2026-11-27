import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { OperationType } from '../../../core/models/operation-type.enum';
import { MaskedAccountPipe } from '../../pipes/masked-account.pipe';
import { MoneyPipe } from '../../pipes/money.pipe';
import { PaymentStatusTagComponent } from '../payment-status-tag/payment-status-tag.component';
import { TransactionReceipt } from './transaction-receipt.model';

@Component({
  selector: 'bp-transaction-receipt',
  imports: [ButtonModule, DatePipe, MaskedAccountPipe, MoneyPipe, PaymentStatusTagComponent, RouterLink],
  templateUrl: './transaction-receipt.component.html',
  styleUrl: './transaction-receipt.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TransactionReceiptComponent {
  readonly receipt = input.required<TransactionReceipt>();
  readonly showPaymentLink = input<boolean>(true);

  protected readonly title = computed(() =>
    this.receipt().type === OperationType.Payment ? 'Pago realizado' : 'Devolución registrada',
  );
  protected readonly operationLabel = computed(() =>
    this.receipt().type === OperationType.Payment ? 'Número de pago' : 'Número de devolución',
  );
}
