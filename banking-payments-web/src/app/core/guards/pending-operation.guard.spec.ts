import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';
import { Confirmation, ConfirmationService } from 'primeng/api';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { IdempotencyService } from '../services/idempotency.service';
import { pendingOperationGuard } from './pending-operation.guard';

describe('pendingOperationGuard', () => {
  const hasPending = vi.fn();
  const confirm = vi.fn();

  beforeEach(() => {
    vi.resetAllMocks();

    TestBed.configureTestingModule({
      providers: [
        {
          provide: IdempotencyService,
          useValue: { hasPending },
        },
        {
          provide: ConfirmationService,
          useValue: { confirm },
        },
      ],
    });
  });

  function executeGuard() {
    return TestBed.runInInjectionContext(() =>
      pendingOperationGuard({}, {} as ActivatedRouteSnapshot, {} as RouterStateSnapshot, {} as RouterStateSnapshot),
    );
  }

  it('allows navigation when no financial operation is pending', () => {
    hasPending.mockReturnValue(false);

    const result = executeGuard();

    expect(result).toBe(true);
    expect(confirm).not.toHaveBeenCalled();
  });

  it('requests confirmation when a financial operation is pending', () => {
    hasPending.mockReturnValue(true);

    const result = executeGuard();

    expect(result).toBeInstanceOf(Promise);
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(confirm).toHaveBeenCalledWith(
      expect.objectContaining({
        header: 'Operación financiera pendiente',
        acceptLabel: 'Salir',
        rejectLabel: 'Permanecer',
        accept: expect.any(Function),
        reject: expect.any(Function),
      }),
    );
  });

  it('allows navigation when the user accepts the warning', async () => {
    hasPending.mockReturnValue(true);

    const result = executeGuard();
    const confirmation = confirm.mock.calls[0][0] as Confirmation;

    confirmation.accept?.();

    await expect(result).resolves.toBe(true);
  });

  it('prevents navigation when the user rejects the warning', async () => {
    hasPending.mockReturnValue(true);

    const result = executeGuard();
    const confirmation = confirm.mock.calls[0][0] as Confirmation;

    confirmation.reject?.();

    await expect(result).resolves.toBe(false);
  });
});
