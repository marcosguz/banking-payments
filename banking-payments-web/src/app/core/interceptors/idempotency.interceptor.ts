import { HttpContextToken, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { APP_CONFIG } from '../config/app-config';

export const IDEMPOTENCY_HEADER = 'X-Idempotency-Key';

export const IDEMPOTENCY_KEY = new HttpContextToken<string | null>(() => null);

export const idempotencyInterceptor: HttpInterceptorFn = (request, next) => {
  const key = request.context.get(IDEMPOTENCY_KEY);
  const financialPath = isFinancialPostPath(request.url, inject(APP_CONFIG).apiBaseUrl);
  if (request.method !== 'POST' || key === null || !financialPath) {
    return next(request);
  }
  return next(request.clone({ setHeaders: { [IDEMPOTENCY_HEADER]: key } }));
};

export function isFinancialPostPath(url: string, apiBaseUrl: string): boolean {
  const path = url.split('?')[0];
  if (!path.startsWith(apiBaseUrl)) {
    return false;
  }
  const relative = path.slice(apiBaseUrl.length);
  return relative === '/payments' || /^\/payments\/[1-9]\d*\/refunds$/.test(relative);
}
