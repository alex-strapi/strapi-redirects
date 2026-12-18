import csvtojson from 'csvtojson';
import { normalizeRedirectInput } from '../../../server/src/helpers/redirectInput';

export interface RedirectImportType {
  source: string;
  destination: string;
  permanent: boolean;
}

export interface ValidationResult extends RedirectImportType {
  status: 'VALID' | 'INVALID';
  reason?: string;
  details: { type: 'NEW' | 'LOOP_DETECTED' | 'DUPLICATE' | 'INVALID' };
}

export class CsvImportError extends Error {}

const REQUIRED_COLUMNS = ['source', 'destination'];

/**
 * Follow the chain from `destination` through the other rows and report whether it leads back
 * to `origin`.
 */
const isIndirectLoop = (
  redirects: RedirectImportType[],
  destination: string,
  origin: string,
  checked: Set<string> = new Set()
): boolean => {
  if (checked.has(destination)) return false;
  checked.add(destination);

  for (const redirect of redirects) {
    if (redirect.source !== destination) continue;
    if (redirect.destination === origin) return true;
    if (isIndirectLoop(redirects, redirect.destination, origin, checked)) return true;
  }

  return false;
};

const lowerCaseKeys = (row: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(row).map(([key, value]) => [key.trim().toLowerCase(), value]));

/**
 * Parse a CSV of redirects and check each row before anything is sent to the server.
 *
 * Column names are case-insensitive. `permanent` accepts true/false, yes/no, 1/0,
 * permanent/temporary or a status code (301/308 vs 302/307), and defaults to false when the
 * column is missing.
 *
 * @throws CsvImportError when the file can't be used at all (empty, missing columns).
 */
export const parseAndValidateCSV = async (data: string): Promise<ValidationResult[]> => {
  let rawRows: Record<string, unknown>[];

  try {
    rawRows = await csvtojson({ trim: true, checkType: false }).fromString(
      data.replace(/^\uFEFF/, '')
    );
  } catch (error) {
    throw new CsvImportError('The file could not be read as CSV.');
  }

  if (rawRows.length === 0) {
    throw new CsvImportError('The CSV file has no redirects in it.');
  }

  const rows = rawRows.map(lowerCaseKeys);
  const missing = REQUIRED_COLUMNS.filter((column) => !(column in rows[0]));
  if (missing.length > 0) {
    throw new CsvImportError(
      `The CSV file is missing the ${missing.map((m) => `'${m}'`).join(' and ')} column${
        missing.length > 1 ? 's' : ''
      }.`
    );
  }

  const parsed = rows.map((row) => {
    const input = normalizeRedirectInput(row);
    return { row, input };
  });

  const validRows = parsed
    .filter(({ input }) => input.ok)
    .map(({ input }) => input.data as RedirectImportType);

  const seenSources = new Set<string>();

  return parsed.map(({ row, input }): ValidationResult => {
    if (!input.ok || !input.data) {
      return {
        source: String(row.source ?? ''),
        destination: String(row.destination ?? ''),
        permanent: false,
        status: 'INVALID',
        reason: (input.errorMessage || 'Invalid row').replace(/^Invalid redirect: /, ''),
        details: { type: 'INVALID' },
      };
    }

    const redirect = input.data;

    if (redirect.source === redirect.destination) {
      return {
        ...redirect,
        status: 'INVALID',
        reason: 'Source and destination are the same',
        details: { type: 'LOOP_DETECTED' },
      };
    }

    if (seenSources.has(redirect.source)) {
      return {
        ...redirect,
        status: 'INVALID',
        reason: 'Duplicate source earlier in the file',
        details: { type: 'DUPLICATE' },
      };
    }
    seenSources.add(redirect.source);

    const others = validRows.filter((other) => other !== redirect);
    if (isIndirectLoop(others, redirect.destination, redirect.source)) {
      return {
        ...redirect,
        status: 'INVALID',
        reason: 'Creates a redirect loop with other rows',
        details: { type: 'LOOP_DETECTED' },
      };
    }

    return { ...redirect, status: 'VALID', details: { type: 'NEW' } };
  });
};
