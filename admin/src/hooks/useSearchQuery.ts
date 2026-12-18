import { useCallback, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

export const DEFAULT_PAGE_SIZE = 10;
export const PAGE_SIZES = [10, 20, 50, 100];

interface SearchQuery {
  pageSize: number;
  page: number;
  setNewPage: (newPage: number) => void;
  setNewPageSize: (newPageSize: number) => void;
}

const readPositiveInt = (value: string | null, fallback: number) => {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
};

/**
 * Keep the list's page and page size in the URL so a refresh or a shared link shows the same
 * page.
 */
const useSearchQuery = (): SearchQuery => {
  const { search, pathname } = useLocation();
  const navigate = useNavigate();

  const updateParams = useCallback(
    (changes: Record<string, string>) => {
      const params = new URLSearchParams(search);
      Object.entries(changes).forEach(([key, value]) => params.set(key, value));
      const next = params.toString();
      if (next !== new URLSearchParams(search).toString()) {
        navigate({ pathname, search: `?${next}` });
      }
    },
    [search, pathname, navigate]
  );

  return useMemo(() => {
    const params = new URLSearchParams(search);

    return {
      page: readPositiveInt(params.get('page'), 1),
      pageSize: readPositiveInt(params.get('pageSize'), DEFAULT_PAGE_SIZE),
      setNewPage: (newPage: number) => updateParams({ page: String(newPage) }),
      setNewPageSize: (newPageSize: number) =>
        updateParams({ pageSize: String(newPageSize), page: '1' }),
    };
  }, [search, updateParams]);
};

export { useSearchQuery };
