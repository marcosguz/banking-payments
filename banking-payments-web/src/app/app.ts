import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { IdempotencyService } from './core/services/idempotency.service';

@Component({
  selector: 'bp-root',
  imports: [RouterOutlet, ToastModule, ConfirmDialogModule],
  templateUrl: './app.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(window:beforeunload)': 'warnBeforeUnload($event)',
  },
})
export class App {
  private readonly idempotency = inject(IdempotencyService);

  protected warnBeforeUnload(event: BeforeUnloadEvent): void {
    if (this.idempotency.hasPending()) {
      event.preventDefault();
    }
  }
}
