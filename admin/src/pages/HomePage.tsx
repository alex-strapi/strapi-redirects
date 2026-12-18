import { useIntl } from 'react-intl';
import * as qs from 'qs';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useDebounce } from 'use-debounce';
import { ConfirmDialog, Layouts, useFetchClient, useNotification } from '@strapi/strapi/admin';
import {
  Main,
  Flex,
  Box,
  Button,
  Typography,
  Table,
  Thead,
  Tbody,
  Tr,
  Td,
  Th,
  Checkbox,
  EmptyStateLayout,
  Loader,
  Searchbar,
  SingleSelect,
  SingleSelectOption,
  IconButton,
  Badge,
  Dialog,
  VisuallyHidden,
} from '@strapi/design-system';
import {
  Pencil,
  Plus,
  Trash,
  ChevronUp,
  ChevronDown,
  Upload,
  Download,
  ExternalLink,
  WarningCircle,
} from '@strapi/icons';

import { PLUGIN_ID } from '../pluginId';
import { RedirectType, PaginationType } from '../../../types/redirectPluginTypes';
import { getTranslation } from '../utils/getTranslation';
import { redirectTableHeaders } from '../utils/redirectTableHeaders';
import { redirectQuery } from '../utils/redirectQuery';
import { downloadTextFile } from '../utils/download';
import { PAGE_SIZES, useSearchQuery } from '../hooks/useSearchQuery';

import { NoContentIcon } from '../components/Icons/NoContentIcon';
import { RedirectModal } from '../components/RedirectModal';
import { ImportModal } from '../components/ImportModal';
import { Pagination } from '../components/Pagination';

const isAbsoluteUrl = (url: string) => /^https?:\/\//i.test(url);

type PendingDelete = { documentIds: string[]; source?: string } | null;

const HomePage = () => {
  const { formatMessage } = useIntl();
  const { toggleNotification } = useNotification();
  const { get, del } = useFetchClient();

  const t = (id: string, defaultMessage: string, values?: Record<string, any>) =>
    formatMessage({ id: getTranslation(id), defaultMessage }, values);

  const headers = redirectTableHeaders(formatMessage);
  const { pageSize, page, setNewPage, setNewPageSize } = useSearchQuery();

  const [isFetching, setIsFetching] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [redirects, setRedirects] = useState<RedirectType[]>([]);
  const [selectedRedirect, setSelectedRedirect] = useState<RedirectType | null>(null);
  const [sortBy, setSortBy] = useState<string>('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearchTerm] = useDebounce(searchTerm.trim(), 400);
  const [pagination, setPagination] = useState<PaginationType>({
    page: 1,
    pageSize,
    pageCount: 1,
    total: 0,
  });

  const [isRedirectModalOpen, setIsRedirectModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [selectedRedirects, setSelectedRedirects] = useState<string[]>([]);
  const [pendingDelete, setPendingDelete] = useState<PendingDelete>(null);

  const getRedirects = useCallback(async () => {
    setIsFetching(true);
    try {
      const queryString = qs.stringify(
        redirectQuery({ sortBy, sortOrder, pageSize, page, searchQuery: debouncedSearchTerm }),
        { encodeValuesOnly: true }
      );
      const { data }: any = await get(`/${PLUGIN_ID}?${queryString}`);

      setRedirects(data.redirects);
      setPagination(data.meta.pagination);

      // If deletes emptied the current page, step back to the last page that has entries.
      if (data.redirects.length === 0 && page > 1 && data.meta.pagination.total > 0) {
        setNewPage(data.meta.pagination.pageCount);
      }
    } catch (error) {
      setRedirects([]);
      toggleNotification({
        type: 'danger',
        message: t('notification.fetchError', 'Redirects could not be loaded. Please try again.'),
      });
    } finally {
      setSelectedRedirects([]);
      setIsFetching(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sortBy, sortOrder, pageSize, page, debouncedSearchTerm]);

  useEffect(() => {
    getRedirects();
  }, [getRedirects]);

  // Go back to page 1 when the search changes, but not on first load (keep ?page= from the URL).
  const previousSearch = useRef(debouncedSearchTerm);
  useEffect(() => {
    if (previousSearch.current !== debouncedSearchTerm) {
      previousSearch.current = debouncedSearchTerm;
      setNewPage(1);
    }
  }, [debouncedSearchTerm, setNewPage]);

  const openCreateModal = () => {
    setSelectedRedirect(null);
    setIsRedirectModalOpen(true);
  };

  const openEditModal = (redirect: RedirectType) => {
    setSelectedRedirect(redirect);
    setIsRedirectModalOpen(true);
  };

  const closeRedirectModal = () => {
    setIsRedirectModalOpen(false);
    setSelectedRedirect(null);
  };

  const handleSort = (field: string) => {
    if (sortBy !== field) {
      setSortBy(field);
      setSortOrder('asc');
    } else if (sortOrder === 'asc') {
      setSortOrder('desc');
    } else {
      // Third click goes back to newest first.
      setSortBy('createdAt');
      setSortOrder('desc');
    }
    setNewPage(1);
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    const { documentIds } = pendingDelete;

    const results = await Promise.allSettled(
      documentIds.map((documentId) => del(`/${PLUGIN_ID}/${documentId}`))
    );
    const failed = results.filter((r) => r.status === 'rejected').length;
    const deleted = documentIds.length - failed;

    if (deleted > 0) {
      toggleNotification({
        type: 'success',
        message: t(
          'notification.deleted',
          '{count, plural, one {Redirect deleted} other {# redirects deleted}}',
          { count: deleted }
        ),
      });
    }
    if (failed > 0) {
      toggleNotification({
        type: 'danger',
        message: t('notification.deleteError', 'Some redirects could not be deleted.'),
      });
    }

    setPendingDelete(null);
    getRedirects();
  };

  const handleExport = async () => {
    setIsExporting(true);
    try {
      const { data }: any = await get(`/${PLUGIN_ID}/export`);
      downloadTextFile(data.filename, data.csv);
    } catch (error) {
      toggleNotification({
        type: 'danger',
        message: t('notification.exportError', 'Redirects could not be exported.'),
      });
    } finally {
      setIsExporting(false);
    }
  };

  const pageIds = redirects.map((r) => r.documentId).filter(Boolean) as string[];
  const allSelected = pageIds.length > 0 && selectedRedirects.length === pageIds.length;
  const someSelected = selectedRedirects.length > 0 && !allSelected;
  const hasSearch = debouncedSearchTerm !== '';

  const renderSortIcon = (key: string) => {
    if (sortBy !== key) return null;
    return sortOrder === 'asc' ? <ChevronUp aria-hidden /> : <ChevronDown aria-hidden />;
  };

  return (
    <Main>
      <Layouts.Header
        title={t('plugin.name', 'Redirects')}
        subtitle={t(
          'pages.homePage.header.subtitle',
          '{number, plural, =0 {# entries} one {# entry} other {# entries}} found',
          { number: pagination?.total ?? 0 }
        )}
        primaryAction={
          <Button startIcon={<Plus />} onClick={openCreateModal}>
            {t('pages.homePage.header.button.redirect', 'Add a Redirect')}
          </Button>
        }
        secondaryAction={
          <Flex gap={2}>
            <Button
              variant="tertiary"
              startIcon={<Upload />}
              onClick={() => setIsImportModalOpen(true)}
            >
              {t('pages.homePage.header.button.import', 'Import')}
            </Button>
            <Button
              variant="tertiary"
              startIcon={<Download />}
              onClick={handleExport}
              loading={isExporting}
              disabled={pagination.total === 0 && !hasSearch}
            >
              {t('pages.homePage.header.button.export', 'Export')}
            </Button>
          </Flex>
        }
      />

      <Layouts.Action
        startActions={
          <Flex gap={3} alignItems="center">
            <Box minWidth="320px">
              <Searchbar
                name="searchbar"
                size="S"
                onClear={() => setSearchTerm('')}
                value={searchTerm}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearchTerm(e.target.value)}
                clearLabel={t('pages.homePage.search.clearLabel', 'Clear search')}
                placeholder={t('pages.homePage.search.placeholder', 'Search redirects...')}
              >
                {t('pages.homePage.search.ariaLabel', 'Search redirects')}
              </Searchbar>
            </Box>
            {selectedRedirects.length > 0 && (
              <Button
                variant="danger-light"
                size="S"
                startIcon={<Trash />}
                onClick={() => setPendingDelete({ documentIds: selectedRedirects })}
              >
                {t(
                  'pages.homePage.bulkDelete',
                  'Delete {count, plural, one {# redirect} other {# redirects}}',
                  { count: selectedRedirects.length }
                )}
              </Button>
            )}
          </Flex>
        }
      />

      <Layouts.Content>
        {isFetching && redirects.length === 0 ? (
          <Flex padding={8} justifyContent="center">
            <Loader>{t('loading', 'Loading...')}</Loader>
          </Flex>
        ) : redirects.length > 0 ? (
          <Flex direction="column" alignItems="stretch" gap={4}>
            <Table colCount={headers.length + 1} rowCount={redirects.length + 1}>
              <Thead>
                <Tr>
                  <Th>
                    <Checkbox
                      aria-label={t(
                        'pages.homePage.table.selectAll',
                        'Select all redirects on this page'
                      )}
                      checked={allSelected ? true : someSelected ? 'indeterminate' : false}
                      onCheckedChange={(checked: boolean | 'indeterminate') =>
                        setSelectedRedirects(checked === true ? pageIds : [])
                      }
                    />
                  </Th>
                  {headers.map((header) => (
                    <Th key={header.key}>
                      {header.isSortable ? (
                        <button
                          type="button"
                          onClick={() => handleSort(header.key)}
                          style={{
                            all: 'unset',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 4,
                          }}
                          aria-sort={
                            sortBy === header.key
                              ? sortOrder === 'asc'
                                ? 'ascending'
                                : 'descending'
                              : undefined
                          }
                        >
                          <Typography variant="sigma" textColor="neutral600">
                            {header.label}
                          </Typography>
                          {renderSortIcon(header.key)}
                        </button>
                      ) : (
                        <VisuallyHidden>{header.label}</VisuallyHidden>
                      )}
                    </Th>
                  ))}
                </Tr>
              </Thead>
              <Tbody>
                {redirects.map((redirect) => (
                  <Tr key={redirect.documentId ?? redirect.id}>
                    <Td>
                      <Checkbox
                        aria-label={t('pages.homePage.table.select', 'Select {source}', {
                          source: redirect.source,
                        })}
                        checked={selectedRedirects.includes(redirect.documentId ?? '')}
                        onCheckedChange={(checked: boolean | 'indeterminate') =>
                          setSelectedRedirects((prev) =>
                            checked === true
                              ? [...prev, redirect.documentId ?? '']
                              : prev.filter((id) => id !== redirect.documentId)
                          )
                        }
                      />
                    </Td>
                    <Td style={{ maxWidth: '32vw' }}>
                      <Typography ellipsis title={redirect.source} fontWeight="semiBold">
                        {redirect.source}
                      </Typography>
                    </Td>
                    <Td style={{ maxWidth: '32vw' }}>
                      <Flex gap={1} alignItems="center">
                        <Typography ellipsis title={redirect.destination}>
                          {redirect.destination}
                        </Typography>
                        {isAbsoluteUrl(redirect.destination) && (
                          <a
                            href={redirect.destination}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={t(
                              'pages.homePage.table.openDestination',
                              'Open destination'
                            )}
                            style={{ display: 'inline-flex', color: 'inherit' }}
                          >
                            <ExternalLink width="12px" height="12px" aria-hidden />
                          </a>
                        )}
                      </Flex>
                    </Td>
                    <Td>
                      {redirect.permanent ? (
                        <Badge backgroundColor="success100" textColor="success700">
                          {t('overview.table.permanent', 'Permanent')}
                        </Badge>
                      ) : (
                        <Badge backgroundColor="neutral150" textColor="neutral700">
                          {t('overview.table.temporary', 'Temporary')}
                        </Badge>
                      )}
                    </Td>
                    <Td>
                      <Flex gap={1} justifyContent="flex-end">
                        <IconButton
                          variant="ghost"
                          label={t('pages.homePage.table.edit', 'Edit {source}', {
                            source: redirect.source,
                          })}
                          onClick={() => openEditModal(redirect)}
                        >
                          <Pencil />
                        </IconButton>
                        <IconButton
                          variant="ghost"
                          label={t('pages.homePage.table.delete', 'Delete {source}', {
                            source: redirect.source,
                          })}
                          onClick={() =>
                            redirect.documentId &&
                            setPendingDelete({
                              documentIds: [redirect.documentId],
                              source: redirect.source,
                            })
                          }
                        >
                          <Trash />
                        </IconButton>
                      </Flex>
                    </Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>

            <Flex justifyContent="space-between" alignItems="center">
              <Flex gap={2} alignItems="center">
                <SingleSelect
                  size="S"
                  aria-label={t('pages.homePage.entries.title', 'Entries per page')}
                  onChange={(value: string | number) => setNewPageSize(Number(value))}
                  value={String(pageSize)}
                >
                  {PAGE_SIZES.map((size) => (
                    <SingleSelectOption key={size} value={String(size)}>
                      {size}
                    </SingleSelectOption>
                  ))}
                </SingleSelect>
                <Typography variant="pi" textColor="neutral600">
                  {t('pages.homePage.entries.title', 'Entries per page')}
                </Typography>
              </Flex>

              {pagination.pageCount > 1 && (
                <Pagination
                  activePage={pagination.page}
                  pageCount={pagination.pageCount}
                  handlePageChange={setNewPage}
                />
              )}
            </Flex>
          </Flex>
        ) : (
          <EmptyStateLayout
            icon={<NoContentIcon />}
            content={
              hasSearch
                ? t('overview.table.body.empty.search', 'No redirects match your search.')
                : t('overview.table.body.empty.content', "You don't have any redirects yet...")
            }
            action={
              hasSearch ? undefined : (
                <Button variant="secondary" startIcon={<Plus />} onClick={openCreateModal}>
                  {t('overview.table.body.empty.button', 'Create your first Redirect')}
                </Button>
              )
            }
          />
        )}
      </Layouts.Content>

      <RedirectModal
        visible={isRedirectModalOpen}
        selectedRedirect={selectedRedirect}
        handleCloseRedirectModal={closeRedirectModal}
        onRedirectSaved={getRedirects}
      />

      <ImportModal
        visible={isImportModalOpen}
        handleCloseImportModal={() => setIsImportModalOpen(false)}
        onImported={getRedirects}
      />

      <Dialog.Root
        open={pendingDelete !== null}
        onOpenChange={(open: boolean) => !open && setPendingDelete(null)}
      >
        <ConfirmDialog onConfirm={confirmDelete} variant="danger" icon={<WarningCircle />}>
          {pendingDelete?.source !== undefined
            ? t(
                'pages.homePage.confirm.delete',
                "Delete the redirect from {source}? This can't be undone.",
                { source: pendingDelete.source }
              )
            : t(
                'pages.homePage.confirm.bulkDelete',
                "Delete {count, plural, one {# redirect} other {# redirects}}? This can't be undone.",
                { count: pendingDelete?.documentIds.length ?? 0 }
              )}
        </ConfirmDialog>
      </Dialog.Root>
    </Main>
  );
};

export { HomePage };
