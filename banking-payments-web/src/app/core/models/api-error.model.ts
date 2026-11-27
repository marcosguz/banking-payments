export type ApiErrorKind =
  | 'validation'
  | 'not-found'
  | 'conflict'
  | 'business-rule'
  | 'server'
  | 'unavailable'
  | 'network'
  | 'timeout'
  | 'invalid-response'
  | 'unknown';

const UNCERTAIN_KINDS: ReadonlySet<ApiErrorKind> = new Set(['server', 'network', 'timeout', 'invalid-response']);

export class ApiError extends Error {
  constructor(
    readonly kind: ApiErrorKind,
    readonly status: number | null,
    readonly apiMessage: string | null = null,
    readonly details: string | null = null,
    readonly traceId: string | null = null,
  ) {
    super(apiMessage ?? kind);
    this.name = 'ApiError';
  }

  get outcomeUncertain(): boolean {
    return UNCERTAIN_KINDS.has(this.kind);
  }

  get retryable(): boolean {
    return this.outcomeUncertain || this.kind === 'unavailable';
  }
}
