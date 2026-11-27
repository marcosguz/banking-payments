import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { SelectModule } from 'primeng/select';
import { TooltipModule } from 'primeng/tooltip';
import { EntityId } from '../../../../core/models/entity-id.model';
import { CustomerContextService } from '../../../../core/services/customer-context.service';
import { NotificationService } from '../../../../core/services/notification.service';

interface CustomerOption {
  readonly label: string;
  readonly value: EntityId;
}

@Component({
  selector: 'bp-customer-selector',
  imports: [FormsModule, SelectModule, TooltipModule],
  templateUrl: './customer-selector.component.html',
  styleUrl: './customer-selector.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CustomerSelectorComponent {
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);
  protected readonly context = inject(CustomerContextService);

  protected readonly options = computed<CustomerOption[]>(() =>
    this.context.customers().map((customer) => ({ label: customer.name, value: customer.customerId })),
  );

  protected onSelect(customerId: EntityId | null): void {
    if (customerId === null) {
      return;
    }
    const result = this.context.select(customerId);
    if (result === 'changed') {
      void this.router.navigateByUrl('/dashboard');
    } else if (result === 'blocked') {
      this.notifications.warning(
        'Cambio de cliente no disponible',
        'Hay una operación financiera en curso o con resultado incierto. Resuélvala antes de cambiar de cliente.',
      );
    }
  }
}
