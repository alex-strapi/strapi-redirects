import type { ImportResult } from '../../../types/redirectPluginTypes';
import { normalizeRedirectInput } from './redirectInput';
import { validateRedirect } from './redirectValidationHelper';

const UID = 'plugin::redirects.redirect';

export interface ImportOptions {
  /** Update redirects whose source already exists instead of rejecting them as duplicates. */
  overwrite?: boolean;
}

/**
 * Import rows one at a time so that each row is validated against everything imported before
 * it. A bad row never stops the rest of the import; its status says what went wrong.
 */
export async function importRedirects(
  rows: unknown[],
  { overwrite = false }: ImportOptions = {}
): Promise<ImportResult[]> {
  const results: ImportResult[] = [];

  for (const row of rows) {
    const raw = (row && typeof row === 'object' ? row : {}) as Record<string, any>;
    const input = normalizeRedirectInput(row);

    if (!input.ok) {
      results.push({
        source: typeof raw.source === 'string' ? raw.source : '',
        destination: typeof raw.destination === 'string' ? raw.destination : '',
        permanent: Boolean(raw.permanent),
        status: 'INVALID',
        reason: input.errorMessage,
        details: input.details,
      });
      continue;
    }

    const data = input.data;

    try {
      const [existing] = await strapi.documents(UID).findMany({
        filters: { source: data.source },
        limit: 1,
      });

      if (existing && !overwrite) {
        results.push({
          ...data,
          status: 'INVALID',
          reason: "Duplicate redirect: A redirect with the same 'Source' already exists.",
          details: { type: 'DUPLICATE' },
        });
        continue;
      }

      const validity = await validateRedirect(data, existing?.documentId);
      if (!validity.ok) {
        results.push({
          ...data,
          status: 'INVALID',
          reason: validity.errorMessage,
          details: validity.details,
        });
        continue;
      }

      if (existing) {
        await strapi.documents(UID).update({ documentId: existing.documentId, data } as any);
        results.push({ ...data, status: 'UPDATED', details: { type: 'UPDATED' } });
      } else {
        await strapi.documents(UID).create({ data } as any);
        results.push({ ...data, status: 'CREATED', details: { type: 'CREATED' } });
      }
    } catch (error: any) {
      strapi.log?.error?.(`[redirects] Failed to import redirect ${data.source}`, error);
      results.push({ ...data, status: 'ERROR', error: error?.message ?? 'Unknown error' });
    }
  }

  return results;
}
