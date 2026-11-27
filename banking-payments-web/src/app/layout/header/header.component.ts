import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import { PopoverModule } from 'primeng/popover';
import { TooltipModule } from 'primeng/tooltip';
import { APP_CONFIG } from '../../core/config/app-config';
import { NotificationSeverity } from '../../core/models/notification.model';
import { CustomerContextService } from '../../core/services/customer-context.service';
import { NotificationService } from '../../core/services/notification.service';
import { CustomerSelectorComponent } from '../../features/customers/components/customer-selector/customer-selector.component';

@Component({
  selector: 'bp-header',
  imports: [DatePipe, ButtonModule, PopoverModule, TooltipModule, CustomerSelectorComponent],
  templateUrl: './header.component.html',
  styleUrl: './header.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HeaderComponent {
  readonly menuOpen = input(false);
  readonly menuToggled = output<void>();

  private readonly context = inject(CustomerContextService);
  private readonly notificationService = inject(NotificationService);

  protected readonly applicationName = inject(APP_CONFIG).applicationName;

  protected readonly notifications = computed(() =>
    this.notificationService.getByCustomer(this.context.selectedCustomerId()),
  );

  protected readonly unreadCount = computed(() => this.notifications().filter((item) => !item.read).length);

  protected markAsRead(id: string): void {
    this.notificationService.markAsRead(id, this.context.selectedCustomerId());
  }

  protected markAllAsRead(): void {
    this.notificationService.markAllAsRead(this.context.selectedCustomerId());
  }

  protected notificationIcon(severity: NotificationSeverity): string {
    switch (severity) {
      case 'success':
        return 'pi pi-check-circle';
      case 'warn':
        return 'pi pi-exclamation-triangle';
      case 'error':
        return 'pi pi-times-circle';
    }
  }
}
