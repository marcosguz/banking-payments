import { ChangeDetectionStrategy, Component, computed, effect, inject, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { SkeletonModule } from 'primeng/skeleton';
import { TableModule } from 'primeng/table';
import { TooltipModule } from 'primeng/tooltip';
import { Account } from '../../../../core/models/banking.model';
import { CustomerContextService } from '../../../../core/services/customer-context.service';
import { EmptyStateComponent } from '../../../../shared/components/empty-state/empty-state.component';
import { ErrorStateComponent } from '../../../../shared/components/error-state/error-state.component';
import { MaskedAccountPipe } from '../../../../shared/pipes/masked-account.pipe';
import { MoneyPipe } from '../../../../shared/pipes/money.pipe';
import { AccountStore } from '../../services/account.store';

@Component({
  selector: 'bp-accounts-page',
  imports: [
    ButtonModule,
    SkeletonModule,
    TableModule,
    TooltipModule,
    RouterLink,
    MoneyPipe,
    MaskedAccountPipe,
    EmptyStateComponent,
    ErrorStateComponent,
  ],
  templateUrl: './accounts-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountsPageComponent {
  protected readonly context = inject(CustomerContextService);
  protected readonly accountStore = inject(AccountStore);
  protected readonly rows = computed<Account[]>(() => [...this.accountStore.accounts()]);

  constructor() {
    effect(() => {
      if (this.context.selectedCustomerId() !== null) {
        untracked(() => this.accountStore.refresh());
      }
    });
  }
}
