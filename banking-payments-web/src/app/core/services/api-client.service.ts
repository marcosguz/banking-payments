import { HttpClient, HttpContext, HttpHeaders, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { APP_CONFIG } from '../config/app-config';
import { ApiHeader, ApiSuccess } from '../models/api-envelope.model';
import { ApiError } from '../models/api-error.model';
import { parseApiJson } from '../../shared/utils/json-codec.utils';
import { isRecord } from './api-error.mapper';

export type QueryParams = Readonly<Record<string, string | number | null | undefined>>;

@Injectable({ providedIn: 'root' })
export class ApiClient {
  private readonly http = inject(HttpClient);
  private readonly config = inject(APP_CONFIG);

  get<T>(path: string, query: QueryParams = {}): Observable<ApiSuccess<T>> {
    return this.http
      .get(this.url(path), { params: toHttpParams(query), responseType: 'text', headers: ACCEPT_JSON })
      .pipe(map((body) => decodeSuccess<T>(body)));
  }

  post<T>(path: string, jsonBody: string, context: HttpContext): Observable<ApiSuccess<T>> {
    return this.http
      .post(this.url(path), jsonBody, {
        responseType: 'text',
        headers: ACCEPT_JSON.set('Content-Type', 'application/json'),
        context,
      })
      .pipe(map((body) => decodeSuccess<T>(body)));
  }

  private url(path: string): string {
    return `${this.config.apiBaseUrl}${path}`;
  }
}

const ACCEPT_JSON = new HttpHeaders({ Accept: 'application/json' });

function toHttpParams(query: QueryParams): HttpParams {
  return Object.entries(query).reduce(
    (params, [name, value]) => (value === null || value === undefined ? params : params.set(name, String(value))),
    new HttpParams(),
  );
}

export function decodeSuccess<T>(body: string): ApiSuccess<T> {
  let parsed: unknown;
  try {
    parsed = parseApiJson(body);
  } catch {
    throw new ApiError('invalid-response', null);
  }
  if (!isRecord(parsed)) {
    throw new ApiError('invalid-response', null);
  }
  const header = parsed['header'];
  const data = parsed['data'];
  if (!isHeader(header)) {
    throw new ApiError('invalid-response', null);
  }
  if (parsed['error'] !== null || data === null || data === undefined) {
    throw new ApiError('invalid-response', null, null, null, header.uuid);
  }
  return { data: data as T, header };
}

function isHeader(value: unknown): value is ApiHeader {
  return isRecord(value) && typeof value['uuid'] === 'string' && typeof value['applicationId'] === 'string';
}
