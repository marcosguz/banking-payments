export interface ApiHeader {
  readonly applicationId: string;
  readonly uuid: string;
  readonly transactionTime: string;
}

export interface ApiErrorBody {
  readonly code: string;
  readonly message: string;
  readonly details: string;
  readonly date: string;
}

export interface SuccessEnvelope<T> {
  readonly header: ApiHeader;
  readonly data: T;
  readonly error: null;
}

export interface ErrorEnvelope {
  readonly header: ApiHeader;
  readonly data: null;
  readonly error: ApiErrorBody;
}

export type EnvelopeResponse<T> = SuccessEnvelope<T> | ErrorEnvelope;

export interface ApiSuccess<T> {
  readonly data: T;
  readonly header: ApiHeader;
}

export interface Page<T> {
  readonly content: readonly T[];
  readonly page: number;
  readonly size: number;
  readonly totalElements: number;
  readonly totalPages: number;
  readonly first: boolean;
  readonly last: boolean;
}
