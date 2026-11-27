import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'bp-empty-state',
  templateUrl: './empty-state.component.html',
  styleUrl: './empty-state.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmptyStateComponent {
  readonly title = input.required<string>();
  readonly message = input<string>('');
  readonly icon = input<string>('pi pi-inbox');
}
