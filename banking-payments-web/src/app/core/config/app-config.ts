import { InjectionToken } from '@angular/core';

export interface AppConfig {
  readonly applicationName: string;
  readonly apiBaseUrl: string;
  readonly httpTimeoutMs: number;
  readonly defaultPageSize: number;
  readonly pageSizeOptions: readonly number[];
  readonly currency: string;
  readonly locale: string;
}

export const DEFAULT_APP_CONFIG: AppConfig = {
  applicationName: 'Banking Payments',
  apiBaseUrl: '/api/v1',
  httpTimeoutMs: 30_000,
  defaultPageSize: 20,
  pageSizeOptions: [10, 20, 50, 100],
  currency: 'USD',
  locale: 'es',
};

export const APP_CONFIG = new InjectionToken<AppConfig>('APP_CONFIG', {
  providedIn: 'root',
  factory: () => DEFAULT_APP_CONFIG,
});
