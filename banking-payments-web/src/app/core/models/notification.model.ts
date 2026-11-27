import { EntityId } from './entity-id.model';

export type NotificationSeverity = 'success' | 'warn' | 'error';

export interface AppNotification {
  readonly id: string;
  readonly customerId: EntityId | null;
  readonly severity: NotificationSeverity;
  readonly summary: string;
  readonly detail: string;
  readonly createdAt: string;
  readonly read: boolean;
}
