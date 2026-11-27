import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError, timeout } from 'rxjs';
import { APP_CONFIG } from '../config/app-config';
import { toApiError } from '../services/api-error.mapper';

export const errorInterceptor: HttpInterceptorFn = (request, next) => {
  const config = inject(APP_CONFIG);
  if (!request.url.startsWith(config.apiBaseUrl)) {
    return next(request);
  }
  return next(request).pipe(
    timeout(config.httpTimeoutMs),
    catchError((failure: unknown) => throwError(() => toApiError(failure))),
  );
};
