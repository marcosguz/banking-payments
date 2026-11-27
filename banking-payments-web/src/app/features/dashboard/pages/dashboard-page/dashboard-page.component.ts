import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { SkeletonModule } from 'primeng/skeleton';
import { EntityId } from '../../../../core/models/entity-id.model';
import { CustomerContextService } from '../../../../core/services/customer-context.service';
import { EmptyStateComponent } from '../../../../shared/components/empty-state/empty-state.component';
import { ErrorStateComponent } from '../../../../shared/components/error-state/error-state.component';
import { MaskedAccountPipe } from '../../../../shared/pipes/masked-account.pipe';
import { MoneyPipe } from '../../../../shared/pipes/money.pipe';
import { AccountStore } from '../../../accounts/services/account.store';
import { BalanceChartComponent } from '../../components/balance-chart/balance-chart.component';
import { DashboardMovementsStore } from '../../services/dashboard-movements.store';
import { buildBalanceSummary } from '../../utils/balance-chart.utils';

@Component({
  selector: 'bp-dashboard-page',
  imports: [
    DatePipe,
    FormsModule,
    RouterLink,
    ButtonModule,
    SelectModule,
    SkeletonModule,
    MoneyPipe,
    MaskedAccountPipe,
    EmptyStateComponent,
    ErrorStateComponent,
    BalanceChartComponent,
  ],
  providers: [DashboardMovementsStore],
  templateUrl: './dashboard-page.component.html',
  styleUrl: './dashboard-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardPageComponent {
  protected readonly context = inject(CustomerContextService);
  protected readonly accountStore = inject(AccountStore);
  protected readonly movementStore = inject(DashboardMovementsStore);

  private readonly preferredAccount = signal<{
    customerId: EntityId;
    accountId: EntityId;
  } | null>(null);

  protected readonly selectedAccount = computed(() => {
    const customerId = this.context.selectedCustomerId();
    const preferred = this.preferredAccount();
    const accounts = this.accountStore.accounts();

    if (preferred?.customerId === customerId) {
      return accounts.find((account) => account.accountId === preferred?.accountId) ?? accounts[0] ?? null;
    }

    return accounts[0] ?? null;
  });

  protected readonly selectedAccountId = computed(() => this.selectedAccount()?.accountId ?? null);

  protected readonly accountOptions = computed(() =>
    this.accountStore.accounts().map((account) => ({
      label: `Cuenta •••• ${account.accountNumber.slice(-4)}`,
      value: account.accountId,
    })),
  );

  protected readonly balanceSummary = computed(() => {
    const account = this.selectedAccount();
    const selection = this.movementStore.selection();

    if (
      account === null ||
      selection?.customerId !== account.customerId ||
      selection?.accountId !== account.accountId ||
      !this.movementStore.loaded()
    ) {
      return null;
    }

    return buildBalanceSummary(this.movementStore.movements(), account.balance);
  });

  protected readonly recentMovements = computed(() =>
    this.balanceSummary() !== null ? this.movementStore.movements().slice(0, 5) : [],
  );

  constructor() {
    effect(() => {
      if (this.context.selectedCustomerId() !== null) {
        untracked(() => this.accountStore.refresh());
      }
    });

    effect(() => {
      const customerId = this.context.selectedCustomerId();
      const accountId = this.selectedAccountId();

      untracked(() => {
        if (customerId === null || accountId === null) {
          this.movementStore.clear();
          return;
        }

        this.movementStore.select(customerId, accountId);
      });
    });
  }

  protected selectAccount(accountId: EntityId): void {
    const customerId = this.context.selectedCustomerId();

    if (customerId !== null && this.accountStore.accounts().some((account) => account.accountId === accountId)) {
      this.preferredAccount.set({ customerId, accountId });
    }
  }

  protected refresh(): void {
    this.accountStore.refresh();
    this.movementStore.refresh();
  }
}
