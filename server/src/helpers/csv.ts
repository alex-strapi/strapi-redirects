import type { RedirectInput } from '../../../types/redirectPluginTypes';

export const CSV_HEADERS = ['source', 'destination', 'permanent'] as const;

/**
 * Quote a value for CSV. Values that a spreadsheet would run as a formula get a leading
 * apostrophe so opening an export in Excel or Sheets can't execute anything.
 */
export function escapeCsvValue(value: unknown): string {
  let text = value === undefined || value === null ? '' : String(value);

  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }

  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }

  return text;
}

/**
 * Serialise redirects to CSV in the same format the importer reads.
 */
export function redirectsToCsv(redirects: RedirectInput[]): string {
  const lines = [CSV_HEADERS.join(',')];

  for (const redirect of redirects) {
    lines.push(
      [redirect.source, redirect.destination, redirect.permanent ? 'true' : 'false']
        .map(escapeCsvValue)
        .join(',')
    );
  }

  return `${lines.join('\n')}\n`;
}
