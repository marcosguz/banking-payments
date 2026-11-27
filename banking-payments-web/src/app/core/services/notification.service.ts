import { computed, inject, Injectable, signal } from '@angular/core';
import { MessageService } from 'primeng/api';
import { ApiError } from '../models/api-error.model';
import { EntityId } from '../models/entity-id.model';
import { AppNotification, NotificationSeverity } from '../models/notification.model';
import { toUserMessage } from './error-message.mapper';

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly messages = inject(MessageService);
  private readonly maxNotificationsPerCustomer = 50;

  private readonly state = signal<readonly AppNotification[]>([]);

  readonly notifications = this.state.asReadonly();

  readonly totalUnread = computed(() => this.state().filter((notification) => !notification.read).length);

  success(summary: string, detail: string, customerId: EntityId | null = null): void {
    this.publish('success', summary, detail, customerId, 5000);
  }

  warning(summary: string, detail: string, customerId: EntityId | null = null): void {
    this.publish('warn', summary, detail, customerId, 7000);
  }

  error(summary: string, error: ApiError, customerId: EntityId | null = null): void {
    const reference = error.traceId !== null ? ` Referencia: ${error.traceId}.` : '';

    this.publish('error', summary, `${toUserMessage(error)}${reference}`, customerId, 8000);
  }

  getByCustomer(customerId: EntityId | null): readonly AppNotification[] {
    return this.state().filter(
      (notification) => notification.customerId === null || notification.customerId === customerId,
    );
  }

  markAsRead(id: string, customerId: EntityId | null): void {
    this.state.update((notifications) =>
      notifications.map((notification) =>
        notification.id === id && this.isVisible(notification, customerId)
          ? { ...notification, read: true }
          : notification,
      ),
    );
  }

  markAllAsRead(customerId: EntityId | null): void {
    this.state.update((notifications) =>
      notifications.map((notification) =>
        this.isVisible(notification, customerId) ? { ...notification, read: true } : notification,
      ),
    );
  }

  private publish(
    severity: NotificationSeverity,
    summary: string,
    detail: string,
    customerId: EntityId | null,
    life: number,
  ): void {
    const notification: AppNotification = {
      id: crypto.randomUUID(),
      customerId,
      severity,
      summary,
      detail,
      createdAt: new Date().toISOString(),
      read: false,
    };

    this.state.update((notifications) => {
      let customerCount = 0;

      return [notification, ...notifications].filter((item) => {
        if (item.customerId !== customerId) {
          return true;
        }

        return ++customerCount <= this.maxNotificationsPerCustomer;
      });
    });

    this.messages.add({ severity, summary, detail, life });
  }

  private isVisible(notification: AppNotification, customerId: EntityId | null): boolean {
    return notification.customerId === null || notification.customerId === customerId;
  }
}
