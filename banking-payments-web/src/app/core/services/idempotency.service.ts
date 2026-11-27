import { computed, Injectable, signal } from '@angular/core';
import { EntityId } from '../models/entity-id.model';
import { OperationType } from '../models/operation-type.enum';

export interface PendingOperation {
  readonly key: string;
  readonly type: OperationType;
  readonly customerId: EntityId;
  readonly path: string;
  readonly body: string;
}

@Injectable({ providedIn: 'root' })
export class IdempotencyService {
  private readonly operations = signal<readonly PendingOperation[]>([]);

  readonly pendingOperations = this.operations.asReadonly();
  readonly hasPending = computed(() => this.operations().length > 0);

  begin(type: OperationType, customerId: EntityId, path: string, body: string): PendingOperation {
    const operation: PendingOperation = { key: crypto.randomUUID(), type, customerId, path, body };
    this.operations.update((current) => [...current, operation]);
    return operation;
  }

  find(key: string): PendingOperation | undefined {
    return this.operations().find((operation) => operation.key === key);
  }

  release(key: string): void {
    this.operations.update((current) => current.filter((operation) => operation.key !== key));
  }
}
