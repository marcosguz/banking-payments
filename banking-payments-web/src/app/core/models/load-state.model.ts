import { ApiError } from './api-error.model';

export type LoadStatus = 'idle' | 'loading' | 'success' | 'error';

export interface LoadState<T> {
  readonly status: LoadStatus;
  readonly data: T | null;
  readonly error: ApiError | null;
}

export function idleState<T>(): LoadState<T> {
  return { status: 'idle', data: null, error: null };
}

export function loadingState<T>(previous: T | null = null): LoadState<T> {
  return { status: 'loading', data: previous, error: null };
}

export function successState<T>(data: T): LoadState<T> {
  return { status: 'success', data, error: null };
}

export function errorState<T>(error: ApiError, previous: T | null = null): LoadState<T> {
  return { status: 'error', data: previous, error };
}
