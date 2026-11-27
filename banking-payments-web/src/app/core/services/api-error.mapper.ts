import { HttpErrorResponse } from '@angular/common/http';
import { TimeoutError } from 'rxjs';
import { ApiError, ApiErrorKind } from '../models/api-error.model';
import { parseApiJson } from '../../shared/utils/json-codec.utils';

interface ParsedErrorEnvelope {
  readonly message: string | null;
  readonly details: string | null;
  readonly traceId: string | null;
}

export function toApiError(failure: unknown): ApiError {
  if (failure instanceof ApiError) {
    return failure;
  }
  if (failure instanceof TimeoutError) {
    return new ApiError('timeout', null);
  }
  if (failure instanceof HttpErrorResponse) {
    if (failure.status === 0) {
      return new ApiError('network', null);
    }
    const envelope = readErrorEnvelope(failure.error);
    return new ApiError(kindOf(failure.status), failure.status, envelope.message, envelope.details, envelope.traceId);
  }
  return new ApiError('unknown', null);
}

export function kindOf(status: number): ApiErrorKind {
  switch (status) {
    case 400:
      return 'validation';
    case 404:
      return 'not-found';
    case 409:
      return 'conflict';
    case 422:
      return 'business-rule';
    case 503:
      return 'unavailable';
    default:
      return status >= 500 ? 'server' : 'unknown';
  }
}

function readErrorEnvelope(body: unknown): ParsedErrorEnvelope {
  const empty: ParsedErrorEnvelope = { message: null, details: null, traceId: null };
  if (typeof body !== 'string' || body.trim() === '') {
    return empty;
  }
  try {
    const parsed = parseApiJson(body);
    if (!isRecord(parsed)) {
      return empty;
    }
    const error = isRecord(parsed['error']) ? parsed['error'] : null;
    const header = isRecord(parsed['header']) ? parsed['header'] : null;
    return {
      message: asString(error?.['message']),
      details: asString(error?.['details']),
      traceId: asString(header?.['uuid']),
    };
  } catch {
    return empty;
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asString(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}
