import { computed, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiSuccess } from '../models/api-envelope.model';
import { ApiError } from '../models/api-error.model';
import { EntityId } from '../models/entity-id.model';
import { OperationType } from '../models/operation-type.enum';
import { toApiError } from './api-error.mapper';
import { IdempotencyService, PendingOperation } from './idempotency.service';

export type OperationStatus = 'idle' | 'submitting' | 'succeeded' | 'rejected' | 'uncertain';

interface OperationState<T> {
  readonly status: OperationStatus;
  readonly operation: PendingOperation | null;
  readonly result: ApiSuccess<T> | null;
  readonly error: ApiError | null;
}

export type FinancialOperationEvent<T> =
  | {
      readonly status: 'succeeded';
      readonly operation: PendingOperation;
      readonly result: ApiSuccess<T>;
    }
  | {
      readonly status: 'uncertain' | 'rejected';
      readonly operation: PendingOperation;
      readonly error: ApiError;
    };

const IDLE = { status: 'idle', operation: null, result: null, error: null } as const;

export class FinancialOperation<T> {
  private readonly state = signal<OperationState<T>>(IDLE);

  readonly status = computed(() => this.state().status);
  readonly result = computed(() => this.state().result);
  readonly error = computed(() => this.state().error);
  readonly operation = computed(() => this.state().operation);
  readonly busy = computed(() => this.state().status === 'submitting');
  readonly locked = computed(() => ['submitting', 'uncertain'].includes(this.state().status));

  constructor(
    private readonly idempotency: IdempotencyService,
    private readonly send: (operation: PendingOperation) => Observable<ApiSuccess<T>>,
    private readonly onOutcome?: (event: FinancialOperationEvent<T>) => void,
  ) {}

  submit(type: OperationType, customerId: EntityId, path: string, body: string): void {
    if (this.locked() || this.idempotency.hasPending()) {
      return;
    }

    this.execute(this.idempotency.begin(type, customerId, path, body));
  }

  retry(): void {
    const current = this.state();
    if (current.status !== 'uncertain' || current.operation === null) {
      return;
    }
    this.execute(current.operation);
  }

  reset(): void {
    if (!this.locked()) {
      this.state.set(IDLE);
    }
  }

  private execute(operation: PendingOperation): void {
    this.state.set({ status: 'submitting', operation, result: null, error: null });

    this.send(operation).subscribe({
      next: (result) => {
        this.idempotency.release(operation.key);

        this.state.set({
          status: 'succeeded',
          operation,
          result,
          error: null,
        });

        this.onOutcome?.({
          status: 'succeeded',
          operation,
          result,
        });
      },

      error: (failure: unknown) => {
        const error = toApiError(failure);

        if (error.retryable) {
          this.state.set({
            status: 'uncertain',
            operation,
            result: null,
            error,
          });

          this.onOutcome?.({
            status: 'uncertain',
            operation,
            error,
          });

          return;
        }

        this.idempotency.release(operation.key);

        this.state.set({
          status: 'rejected',
          operation,
          result: null,
          error,
        });

        this.onOutcome?.({
          status: 'rejected',
          operation,
          error,
        });
      },
    });
  }
}
