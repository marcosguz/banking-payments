import { registerLocaleData } from '@angular/common';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import localeEs from '@angular/common/locales/es';
import {
  ApplicationConfig,
  LOCALE_ID,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
  inject,
} from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { providePrimeNG } from 'primeng/config';
import { routes } from './app.routes';
import { DEFAULT_APP_CONFIG } from './core/config/app-config';
import { BankingPreset } from './core/config/theme.preset';
import { errorInterceptor } from './core/interceptors/error.interceptor';
import { idempotencyInterceptor } from './core/interceptors/idempotency.interceptor';
import { CustomerContextService } from './core/services/customer-context.service';

registerLocaleData(localeEs);

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZonelessChangeDetection(),
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withInterceptors([idempotencyInterceptor, errorInterceptor])),
    { provide: LOCALE_ID, useValue: DEFAULT_APP_CONFIG.locale },
    providePrimeNG({
      theme: { preset: BankingPreset, options: { darkModeSelector: false } },
      ripple: false,
    }),
    MessageService,
    ConfirmationService,
    provideAppInitializer(() => inject(CustomerContextService).initialize()),
  ],
};
