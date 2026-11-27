import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { MessageModule } from 'primeng/message';
import { ApiError } from '../../../core/models/api-error.model';
import { toUserMessage } from '../../../core/services/error-message.mapper';

@Component({
  selector: 'bp-error-state',
  imports: [ButtonModule, MessageModule],
  templateUrl: './error-state.component.html',
  styleUrl: './error-state.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ErrorStateComponent {
  readonly error = input.required<ApiError>();
  readonly title = input<string>('No se pudo cargar la información');
  readonly retryable = input<boolean>(true);
  readonly retry = output<void>();

  protected readonly message = computed(() => toUserMessage(this.error()));
}
