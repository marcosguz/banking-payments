import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, map, Observable, of, startWith, Subject, switchMap } from 'rxjs';
import { ApiError } from '../../../core/models/api-error.model';
import { Movement } from '../../../core/models/banking.model';
import { EntityId } from '../../../core/models/entity-id.model';
import { errorState, idleState, LoadState, loadingState, successState } from '../../../core/models/load-state.model';
import { MovementApiService } from '../../movements/services/movement-api.service';

interface MovementSelection {
  readonly customerId: EntityId;
  readonly accountId: EntityId;
}

interface DashboardMovementState {
  readonly selection: MovementSelection | null;
  readonly state: LoadState<readonly Movement[]>;
}

@Injectable()
export class DashboardMovementsStore {
  private readonly api = inject(MovementApiService);

  private readonly pageSize = 20;

  private readonly requests = new Subject<MovementSelection | null>();

  private readonly selected = signal<MovementSelection | null>(null);

  private readonly owned = signal<DashboardMovementState>({
    selection: null,
    state: idleState(),
  });

  private readonly current = computed(() => {
    const selected = this.selected();
    const owned = this.owned();

    return selected !== null &&
      owned.selection?.customerId === selected.customerId &&
      owned.selection?.accountId === selected.accountId
      ? owned.state
      : idleState<readonly Movement[]>();
  });

  readonly selection = this.selected.asReadonly();

  readonly movements = computed(() => this.current().data ?? []);

  readonly status = computed(() => this.current().status);

  readonly error = computed(() => this.current().error);

  readonly loaded = computed(() => this.current().data !== null);

  readonly limit = this.pageSize;

  constructor() {
    this.requests
      .pipe(
        switchMap((selection) =>
          selection === null
            ? of<DashboardMovementState>({
                selection: null,
                state: idleState(),
              })
            : this.fetch(selection),
        ),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe((owned) => this.owned.set(owned));
  }

  select(customerId: EntityId, accountId: EntityId): void {
    const current = this.selected();

    if (current?.customerId === customerId && current.accountId === accountId) {
      return;
    }

    const selection: MovementSelection = {
      customerId,
      accountId,
    };

    this.selected.set(selection);
    this.requests.next(selection);
  }

  refresh(): void {
    const selection = this.selected();

    if (selection !== null) {
      this.requests.next(selection);
    }
  }

  clear(): void {
    this.selected.set(null);
    this.requests.next(null);
  }

  private fetch(selection: MovementSelection): Observable<DashboardMovementState> {
    const previous = this.owned();

    const previousData =
      previous.selection?.customerId === selection.customerId && previous.selection?.accountId === selection.accountId
        ? previous.state.data
        : null;

    return this.api
      .getMovements(selection.customerId, selection.accountId, {
        page: 0,
        size: this.pageSize,
      })
      .pipe(
        map((page) => ({
          selection,
          state: successState(page.content),
        })),
        catchError((error: ApiError) =>
          of({
            selection,
            state: errorState<readonly Movement[]>(error, previousData),
          }),
        ),
        startWith({
          selection,
          state: loadingState(previousData),
        }),
      );
  }
}
