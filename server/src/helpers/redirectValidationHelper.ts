import type { RedirectInput } from '../../../types/redirectPluginTypes';

export interface ValidationResult {
  ok: boolean;
  errorMessage?: string;
  details?: { type: 'LOOP' | 'DUPLICATE' };
}

const UID = 'plugin::redirects.redirect';

/**
 * Find redirects with the given source, optionally leaving out one document (the one being
 * updated).
 */
async function findRedirectsBySource(source: string, excludeId?: string): Promise<any[]> {
  const filters: Record<string, unknown> = { source };
  if (excludeId) {
    filters.documentId = { $ne: excludeId };
  }

  return strapi.documents(UID).findMany({ filters });
}

/**
 * Follow the chain of redirects that starts at `destination` and report whether it ever leads
 * back to `originalSource`.
 */
async function checkUrlLooping(
  originalSource: string,
  destination: string,
  excludeId?: string,
  checkedUrls = new Set<string>()
): Promise<boolean> {
  if (originalSource === destination) return true;
  if (checkedUrls.has(destination)) return false;
  checkedUrls.add(destination);

  const nextHops = await findRedirectsBySource(destination, excludeId);

  for (const hop of nextHops) {
    if (
      hop.destination === originalSource ||
      (await checkUrlLooping(originalSource, hop.destination, excludeId, checkedUrls))
    ) {
      return true;
    }
  }

  return false;
}

/**
 * Check a redirect against the ones already stored: it must not duplicate an existing source and
 * must not create a loop.
 *
 * @param redirectData The redirect to check. Call `normalizeRedirectInput` first.
 * @param id The documentId of the redirect being updated, so it isn't compared with itself.
 */
export async function validateRedirect(
  redirectData: Pick<RedirectInput, 'source' | 'destination'>,
  id?: string
): Promise<ValidationResult> {
  const { source, destination } = redirectData;

  if (source === destination) {
    return {
      ok: false,
      errorMessage: "Invalid redirect: The 'Source' and 'Destination' cannot be the same.",
      details: { type: 'LOOP' },
    };
  }

  const duplicates = await findRedirectsBySource(source, id);
  if (duplicates.length > 0) {
    return {
      ok: false,
      errorMessage: "Duplicate redirect: A redirect with the same 'Source' already exists.",
      details: { type: 'DUPLICATE' },
    };
  }

  if (await checkUrlLooping(source, destination, id)) {
    return {
      ok: false,
      errorMessage:
        "Redirect loop detected: The 'Destination' creates a loop back to the 'Source'.",
      details: { type: 'LOOP' },
    };
  }

  return { ok: true };
}
