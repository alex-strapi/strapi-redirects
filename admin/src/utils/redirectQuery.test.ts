import { describe, expect, it } from 'vitest';
import { redirectQuery } from './redirectQuery';

describe('redirectQuery', () => {
  const base = { sortBy: 'source', sortOrder: 'asc', pageSize: 20, page: 3, searchQuery: '' };

  it('builds sort and pagination', () => {
    expect(redirectQuery(base)).toEqual({
      sort: ['source:asc'],
      pagination: { pageSize: 20, page: 3 },
    });
  });

  it('searches source and destination case-insensitively', () => {
    expect(redirectQuery({ ...base, searchQuery: 'blog' }).filters).toEqual({
      $or: [{ source: { $containsi: 'blog' } }, { destination: { $containsi: 'blog' } }],
    });
  });

  it('ignores a whitespace-only search', () => {
    expect(redirectQuery({ ...base, searchQuery: '   ' }).filters).toBeUndefined();
  });
});
