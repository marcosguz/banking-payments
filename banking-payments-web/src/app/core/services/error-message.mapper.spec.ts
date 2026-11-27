import { HttpErrorResponse } from '@angular/common/http';
import { TimeoutError } from 'rxjs';
import { errorBody } from '../../../testing/api-testing';
import { ApiError } from '../models/api-error.model';
import { toApiError } from './api-error.mapper';
import { toUserMessage, uncertainOutcomeMessage } from './error-message.mapper';

describe('error mapping', () => {
  it('normalizes an API error envelope keeping the backend reference', () => {
    const failure = new HttpErrorResponse({
      status: 422,
      error: errorBody(
        '422',
        'Insufficient account balance',
        'The requested amount exceeds the available balance',
        'ref-1',
      ),
    });

    const error = toApiError(failure);

    expect(error.kind).toBe('business-rule');
    expect(error.status).toBe(422);
    expect(error.traceId).toBe('ref-1');
    expect(toUserMessage(error)).toBe('Saldo insuficiente: el importe supera el saldo disponible de la cuenta.');
  });

  it.each([
    [400, 'validation'],
    [404, 'not-found'],
    [409, 'conflict'],
    [500, 'server'],
    [502, 'server'],
    [503, 'unavailable'],
    [418, 'unknown'],
  ])('maps HTTP %s to %s', (status, kind) => {
    expect(toApiError(new HttpErrorResponse({ status })).kind).toBe(kind);
  });

  it('never exposes raw HTML or invents a reference for non-envelope bodies', () => {
    const error = toApiError(new HttpErrorResponse({ status: 502, error: '<html><body>Bad Gateway</body></html>' }));

    expect(error.traceId).toBeNull();
    expect(error.apiMessage).toBeNull();
    expect(toUserMessage(error)).toBe('Error interno del servidor.');
  });

  it('maps transport failures', () => {
    expect(toApiError(new HttpErrorResponse({ status: 0 })).kind).toBe('network');
    expect(toApiError(new TimeoutError()).kind).toBe('timeout');
    expect(toApiError(new Error('boom')).kind).toBe('unknown');
  });

  it('translates idempotency conflicts and explains uncertain outcomes', () => {
    expect(toUserMessage(new ApiError('conflict', 409, 'Idempotency key conflict'))).toContain('No se reenvió');
    expect(uncertainOutcomeMessage(new ApiError('timeout', null))).toContain('misma clave');
    expect(uncertainOutcomeMessage(new ApiError('unavailable', 503))).toContain('no se procesó');
  });
});
