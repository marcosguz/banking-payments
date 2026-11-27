import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { APP_CONFIG } from '../../core/config/app-config';

interface NavigationItem {
  readonly label: string;
  readonly icon: string;
  readonly route: string;
  readonly exact: boolean;
}

@Component({
  selector: 'bp-sidebar',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './sidebar.component.html',
  styleUrl: './sidebar.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SidebarComponent {
  readonly open = input(false);
  readonly navigated = output<void>();

  protected readonly applicationName = inject(APP_CONFIG).applicationName;
  protected readonly currentYear = new Date().getFullYear();
  protected readonly githubProfileUrl = 'https://github.com/marcosguz';
  protected readonly items: readonly NavigationItem[] = [
    { label: 'Dashboard', icon: 'pi pi-home', route: '/dashboard', exact: true },
    { label: 'Mis cuentas', icon: 'pi pi-wallet', route: '/accounts', exact: false },
    { label: 'Realizar pago', icon: 'pi pi-send', route: '/payments/new', exact: true },
    { label: 'Historial de pagos', icon: 'pi pi-list', route: '/payments', exact: true },
    { label: 'Movimientos', icon: 'pi pi-arrow-right-arrow-left', route: '/movements', exact: true },
  ];
}
