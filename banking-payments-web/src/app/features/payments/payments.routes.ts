import { Routes } from '@angular/router';
import { pendingOperationGuard } from '../../core/guards/pending-operation.guard';
import { PaymentDetailPageComponent } from './pages/payment-detail-page/payment-detail-page.component';
import { PaymentNewPageComponent } from './pages/payment-new-page/payment-new-page.component';
import { PaymentsHistoryPageComponent } from './pages/payments-history-page/payments-history-page.component';

export const PAYMENTS_ROUTES: Routes = [
  { path: '', title: 'Historial de pagos · Banking Payments', component: PaymentsHistoryPageComponent },
  {
    path: 'new',
    title: 'Realizar pago · Banking Payments',
    component: PaymentNewPageComponent,
    canDeactivate: [pendingOperationGuard],
  },
  {
    path: ':paymentId',
    title: 'Detalle de pago · Banking Payments',
    component: PaymentDetailPageComponent,
    canDeactivate: [pendingOperationGuard],
  },
];
