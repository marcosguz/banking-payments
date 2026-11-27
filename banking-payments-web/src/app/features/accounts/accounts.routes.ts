import { Routes } from '@angular/router';
import { AccountDetailPageComponent } from './pages/account-detail-page/account-detail-page.component';
import { AccountsPageComponent } from './pages/accounts-page/accounts-page.component';

export const ACCOUNTS_ROUTES: Routes = [
  { path: '', title: 'Mis cuentas · Banking Payments', component: AccountsPageComponent },
  { path: ':accountId', title: 'Detalle de cuenta · Banking Payments', component: AccountDetailPageComponent },
];
