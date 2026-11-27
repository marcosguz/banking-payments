import { inject } from '@angular/core';
import { CanDeactivateFn } from '@angular/router';
import { ConfirmationService } from 'primeng/api';
import { IdempotencyService } from '../services/idempotency.service';

export const pendingOperationGuard: CanDeactivateFn<unknown> = () => {
  if (!inject(IdempotencyService).hasPending()) {
    return true;
  }
  const confirmation = inject(ConfirmationService);
  return new Promise<boolean>((resolve) => {
    confirmation.confirm({
      header: 'Operación financiera pendiente',
      message:
        'Hay una operación en curso o con resultado incierto. Si sale de esta pantalla, la operación no se cancela ' +
        'y podrá consultar su resultado al volver. ¿Desea salir?',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Salir',
      rejectLabel: 'Permanecer',
      rejectButtonStyleClass: 'p-button-text',
      accept: () => resolve(true),
      reject: () => resolve(false),
    });
  });
};
