import React, { useEffect, useMemo, useState } from 'react';
import styled from 'styled-components';
import { useIntl } from 'react-intl';
import { useFetchClient, useNotification } from '@strapi/strapi/admin';
import {
  Modal,
  Button,
  Flex,
  Typography,
  Box,
  Table,
  Thead,
  Tbody,
  Tr,
  Td,
  Th,
  Badge,
  Checkbox,
  Field,
  Alert,
  TextButton,
} from '@strapi/design-system';
import { File, Upload, Download } from '@strapi/icons';

import { PLUGIN_ID } from '../pluginId';
import { ImportModalProps, ImportResult } from '../../../types/redirectPluginTypes';
import { getTranslation } from '../utils/getTranslation';
import { importTableHeaders } from '../utils/importTableHeaders';
import { CsvImportError, parseAndValidateCSV, ValidationResult } from '../utils/importParser';
import { downloadTextFile, SAMPLE_CSV } from '../utils/download';

const DropZone = styled.label<{ $isDragOver: boolean }>`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: ${({ theme }) => theme.spaces[2]};
  width: 100%;
  padding: ${({ theme }) => theme.spaces[9]} ${({ theme }) => theme.spaces[6]};
  border: 2px dashed
    ${({ $isDragOver, theme }) => ($isDragOver ? theme.colors.primary600 : theme.colors.neutral300)};
  border-radius: ${({ theme }) => theme.borderRadius};
  background: ${({ $isDragOver, theme }) =>
    $isDragOver ? theme.colors.primary100 : theme.colors.neutral100};
  cursor: pointer;
  transition:
    border-color 0.15s,
    background 0.15s;

  &:focus-within {
    outline: 2px solid ${({ theme }) => theme.colors.primary600};
    outline-offset: 2px;
  }
`;

const VisuallyHiddenInput = styled.input`
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
  pointer-events: none;
`;

const ScrollArea = styled(Box)`
  max-height: 50vh;
  overflow: auto;
  scrollbar-color: ${({ theme }) => theme.colors.neutral300} transparent;
`;

type Step = 'select' | 'preview' | 'done';

// Explicit colours rather than Badge's `variant`, which older design-system versions ignore.
const statusColors: Record<string, { backgroundColor: string; textColor: string }> = {
  VALID: { backgroundColor: 'neutral150', textColor: 'neutral700' },
  CREATED: { backgroundColor: 'success100', textColor: 'success700' },
  UPDATED: { backgroundColor: 'primary100', textColor: 'primary700' },
  INVALID: { backgroundColor: 'warning100', textColor: 'warning700' },
  ERROR: { backgroundColor: 'danger100', textColor: 'danger700' },
};

const ImportModal = ({ visible, handleCloseImportModal, onImported }: ImportModalProps) => {
  const { formatMessage } = useIntl();
  const { toggleNotification } = useNotification();
  const { post } = useFetchClient();

  const t = (id: string, defaultMessage: string, values?: Record<string, any>) =>
    formatMessage({ id: getTranslation(id), defaultMessage }, values);

  const [step, setStep] = useState<Step>('select');
  const [rows, setRows] = useState<ValidationResult[]>([]);
  const [results, setResults] = useState<ImportResult[]>([]);
  const [fileName, setFileName] = useState('');
  const [parseError, setParseError] = useState<string | null>(null);
  const [overwrite, setOverwrite] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [isImporting, setIsImporting] = useState(false);

  const headers = importTableHeaders(formatMessage);

  const reset = () => {
    setStep('select');
    setRows([]);
    setResults([]);
    setFileName('');
    setParseError(null);
    setOverwrite(false);
    setIsDragOver(false);
  };

  // Start fresh every time the modal opens.
  useEffect(() => {
    if (visible) reset();
  }, [visible]);

  const validRows = useMemo(() => rows.filter((row) => row.status === 'VALID'), [rows]);

  const counts = useMemo(() => {
    const byStatus = (status: string) => results.filter((r) => r.status === status).length;
    return {
      created: byStatus('CREATED'),
      updated: byStatus('UPDATED'),
      invalid: byStatus('INVALID'),
      errors: byStatus('ERROR'),
    };
  }, [results]);

  const handleFile = async (file: File | undefined | null) => {
    if (!file) return;
    setParseError(null);
    setFileName(file.name);

    try {
      const parsed = await parseAndValidateCSV(await file.text());
      setRows(parsed);
      setStep('preview');
    } catch (error) {
      setRows([]);
      setParseError(
        error instanceof CsvImportError ? error.message : 'The file could not be read as CSV.'
      );
    }
  };

  const handleImport = async () => {
    setIsImporting(true);
    try {
      const payload = validRows.map(({ source, destination, permanent }) => ({
        source,
        destination,
        permanent,
      }));
      const { data } = await post<ImportResult[]>(`/${PLUGIN_ID}/import`, {
        redirects: payload,
        overwrite,
      });

      // Show rows the server rejected alongside the ones the file check already flagged.
      const fileProblems: ImportResult[] = rows
        .filter((row) => row.status === 'INVALID')
        .map((row) => ({ ...row, status: 'INVALID' as const }));

      setResults([...(Array.isArray(data) ? data : []), ...fileProblems]);
      setStep('done');
      onImported?.();
    } catch (error) {
      toggleNotification({
        type: 'danger',
        message: t('modal.import.error', 'The import failed. Please try again.'),
      });
    } finally {
      setIsImporting(false);
    }
  };

  const tableRows: (ValidationResult | ImportResult)[] = step === 'done' ? results : rows;

  return (
    <Modal.Root open={visible} onOpenChange={(open: boolean) => !open && handleCloseImportModal()}>
      <Modal.Content style={{ width: 'min(900px, 92vw)' }}>
        <Modal.Header>
          <Modal.Title>{t('modal.import.title', 'Import Redirects')}</Modal.Title>
        </Modal.Header>

        <Modal.Body>
          <Flex direction="column" alignItems="stretch" gap={4}>
            {parseError && (
              <Alert
                variant="danger"
                closeLabel={t('modal.close', 'Close')}
                onClose={() => setParseError(null)}
                title={fileName}
              >
                {parseError}
              </Alert>
            )}

            {step === 'select' && (
              <>
                <DropZone
                  $isDragOver={isDragOver}
                  onDragEnter={(e) => {
                    e.preventDefault();
                    setIsDragOver(true);
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragOver(true);
                  }}
                  onDragLeave={() => setIsDragOver(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragOver(false);
                    handleFile(e.dataTransfer.files?.[0]);
                  }}
                >
                  <File
                    width="32px"
                    height="32px"
                    fill={isDragOver ? 'primary600' : 'neutral500'}
                  />
                  <Typography variant="delta" textColor={isDragOver ? 'primary600' : 'neutral700'}>
                    {t(
                      'modal.import.dragAndDrop',
                      'Drag and drop your CSV file here, or click to upload'
                    )}
                  </Typography>
                  <VisuallyHiddenInput
                    type="file"
                    accept=".csv,text/csv"
                    onChange={(e) => {
                      handleFile(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                </DropZone>
                <Flex justifyContent="space-between" alignItems="flex-start" gap={4}>
                  <Typography variant="pi" textColor="neutral600">
                    {t(
                      'modal.import.help',
                      'The file needs source and destination columns. An optional permanent column accepts true/false, yes/no or 301/302.'
                    )}
                  </Typography>
                  <TextButton
                    startIcon={<Download />}
                    onClick={() => downloadTextFile('redirects-sample.csv', SAMPLE_CSV)}
                    style={{ whiteSpace: 'nowrap' }}
                  >
                    {t('modal.import.template', 'Download a sample CSV')}
                  </TextButton>
                </Flex>
              </>
            )}

            {step !== 'select' && (
              <Flex justifyContent="space-between" alignItems="center" gap={4} wrap="wrap">
                <Typography variant="omega" fontWeight="semiBold">
                  {step === 'preview'
                    ? t(
                        'modal.import.summary.preview',
                        '{valid} ready to import, {invalid} with problems',
                        {
                          valid: validRows.length,
                          invalid: rows.length - validRows.length,
                        }
                      )
                    : t(
                        'modal.import.summary.result',
                        '{created} created, {updated} updated, {invalid} skipped, {errors} failed',
                        counts
                      )}
                </Typography>
                {step === 'preview' && (
                  <TextButton onClick={reset}>
                    {t('modal.import.chooseAnother', 'Choose another file')}
                  </TextButton>
                )}
              </Flex>
            )}

            {step === 'preview' && (
              <Field.Root
                name="overwrite"
                hint={t(
                  'modal.import.overwrite.hint',
                  "When ticked, rows whose source already exists replace the stored redirect. Otherwise they're skipped as duplicates."
                )}
              >
                <Checkbox
                  checked={overwrite}
                  onCheckedChange={(checked: boolean | 'indeterminate') =>
                    setOverwrite(checked === true)
                  }
                >
                  {t('modal.import.overwrite', 'Update redirects that already exist')}
                </Checkbox>
                <Box paddingTop={1}>
                  <Field.Hint />
                </Box>
              </Field.Root>
            )}

            {step !== 'select' && tableRows.length > 0 && (
              <ScrollArea>
                <Table colCount={headers.length} rowCount={tableRows.length + 1}>
                  <Thead>
                    <Tr>
                      {headers.map((header) => (
                        <Th key={header.key}>
                          <Typography variant="sigma" textColor="neutral600">
                            {header.label}
                          </Typography>
                        </Th>
                      ))}
                    </Tr>
                  </Thead>
                  <Tbody>
                    {tableRows.map((row, idx) => {
                      const reason = (row as any).reason || (row as any).error;
                      return (
                        <Tr key={`${row.source}-${idx}`}>
                          <Td style={{ maxWidth: 220 }}>
                            <Typography ellipsis title={row.source}>
                              {row.source}
                            </Typography>
                          </Td>
                          <Td style={{ maxWidth: 220 }}>
                            <Typography ellipsis title={row.destination}>
                              {row.destination}
                            </Typography>
                          </Td>
                          <Td>
                            <Typography>
                              {row.permanent
                                ? t('overview.table.permanent', 'Permanent')
                                : t('overview.table.temporary', 'Temporary')}
                            </Typography>
                          </Td>
                          <Td style={{ width: 240, minWidth: 200, whiteSpace: 'normal' }}>
                            <Flex direction="column" alignItems="flex-end" gap={1}>
                              <Badge {...(statusColors[row.status] ?? statusColors.VALID)}>
                                {row.status}
                              </Badge>
                              {reason && (
                                <Typography
                                  variant="pi"
                                  textColor="neutral600"
                                  textAlign="right"
                                  style={{ whiteSpace: 'normal', overflowWrap: 'anywhere' }}
                                >
                                  {reason}
                                </Typography>
                              )}
                            </Flex>
                          </Td>
                        </Tr>
                      );
                    })}
                  </Tbody>
                </Table>
              </ScrollArea>
            )}
          </Flex>
        </Modal.Body>

        <Modal.Footer>
          {step === 'done' ? (
            <>
              <span />
              <Button onClick={handleCloseImportModal}>{t('modal.import.done', 'Done')}</Button>
            </>
          ) : (
            <>
              <Button variant="tertiary" onClick={handleCloseImportModal}>
                {t('modal.cancel', 'Cancel')}
              </Button>
              <Button
                startIcon={<Upload />}
                disabled={validRows.length === 0}
                loading={isImporting}
                onClick={handleImport}
              >
                {step === 'select'
                  ? t('pages.homePage.header.button.import', 'Import')
                  : t(
                      'modal.import.confirm',
                      'Import {count, plural, one {# redirect} other {# redirects}}',
                      { count: validRows.length }
                    )}
              </Button>
            </>
          )}
        </Modal.Footer>
      </Modal.Content>
    </Modal.Root>
  );
};

export { ImportModal };
