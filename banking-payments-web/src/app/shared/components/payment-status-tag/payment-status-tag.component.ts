import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TagModule } from 'primeng/tag';
import { PaymentStatus } from '../../../core/models/payment-status.enum';

interface StatusPresentation {
  readonly label: string;
  readonly severity: 'success' | 'warn' | 'info';
  readonly icon: string;
}

const PRESENTATION: Readonly<Record<PaymentStatus, StatusPresentation>> = {
  [PaymentStatus.Completed]: { label: 'Completado', severity: 'success', icon: 'pi pi-check-circle' },
  [PaymentStatus.PartiallyRefunded]: { label: 'Parcialmente devuelto', severity: 'warn', icon: 'pi pi-replay' },
  [PaymentStatus.Refunded]: { label: 'Devuelto completamente', severity: 'info', icon: 'pi pi-undo' },
};

export function paymentStatusLabel(status: PaymentStatus): string {
  return PRESENTATION[status].label;
}

@Component({
  selector: 'bp-payment-status-tag',
  imports: [TagModule],
  templateUrl: './payment-status-tag.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PaymentStatusTagComponent {
  readonly status = input.required<PaymentStatus>();

  protected readonly presentation = computed(() => PRESENTATION[this.status()]);
}
