import { firstRowOf, lastValidPage, toPageRequest } from './pagination.utils';

describe('pagination utils', () => {
  it('translates the PrimeNG first row index into a zero-based page', () => {
    expect(toPageRequest({ first: 40, rows: 20 }, { page: 0, size: 20 })).toEqual({ page: 2, size: 20 });
  });

  it('restarts at the first page when the page size changes', () => {
    expect(toPageRequest({ first: 40, rows: 50 }, { page: 2, size: 20 })).toEqual({ page: 0, size: 50 });
  });

  it('uses the current size when the event has no rows', () => {
    expect(toPageRequest({ first: 10 }, { page: 0, size: 10 })).toEqual({ page: 1, size: 10 });
  });

  it('computes the first row of a page', () => {
    expect(firstRowOf({ page: 3, size: 10 })).toBe(30);
  });

  it('returns the last valid page when the requested page no longer exists', () => {
    expect(lastValidPage({ page: 5, size: 20 }, 2, 0)).toBe(1);
    expect(lastValidPage({ page: 1, size: 20 }, 2, 5)).toBeNull();
    expect(lastValidPage({ page: 0, size: 20 }, 0, 0)).toBeNull();
  });
});
