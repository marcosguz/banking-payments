export interface PageRequest {
  readonly page: number;
  readonly size: number;
}

export interface LazyPageEvent {
  readonly first?: number | null;
  readonly rows?: number | null;
}

export function toPageRequest(event: LazyPageEvent, current: PageRequest): PageRequest {
  const size = event.rows ?? current.size;
  if (size !== current.size) {
    return { page: 0, size };
  }
  const first = event.first ?? 0;
  return { page: Math.floor(first / size), size };
}

export function firstRowOf(request: PageRequest): number {
  return request.page * request.size;
}

export function lastValidPage(request: PageRequest, totalPages: number, contentLength: number): number | null {
  if (contentLength === 0 && request.page > 0 && totalPages > 0 && request.page >= totalPages) {
    return totalPages - 1;
  }
  return null;
}
