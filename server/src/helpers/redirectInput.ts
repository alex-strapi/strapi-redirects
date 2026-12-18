import type { RedirectInput } from '../../../types/redirectPluginTypes';

export const MAX_URL_LENGTH = 2048;

// A single shape rather than a discriminated union: the server tsconfig isn't strict, so
// narrowing on `ok` wouldn't work.
export interface NormalizeResult {
  ok: boolean;
  data?: RedirectInput;
  errorMessage?: string;
  details?: { type: 'INVALID'; field?: string };
}

const TRUE_VALUES = ['true', '1', 'yes', 'y', 'permanent', '301', '308'];
const FALSE_VALUES = ['false', '0', 'no', 'n', 'temporary', '302', '307', ''];

/**
 * Turn a loosely typed `permanent` value (boolean, number or CSV-style string) into a boolean.
 * Returns `undefined` when the value can't be understood.
 */
export function parsePermanent(value: unknown): boolean | undefined {
  if (value === undefined || value === null) return false;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') {
    if (value === 1 || value === 301 || value === 308) return true;
    if (value === 0 || value === 302 || value === 307) return false;
    return undefined;
  }
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (TRUE_VALUES.includes(normalized)) return true;
    if (FALSE_VALUES.includes(normalized)) return false;
  }
  return undefined;
}

const invalid = (errorMessage: string, field?: string): NormalizeResult => ({
  ok: false,
  errorMessage,
  details: { type: 'INVALID', field },
});

/**
 * Validate the shape of a redirect coming from a request body and keep only the known fields.
 * This runs before anything touches the database, so unknown keys never reach it.
 */
export function normalizeRedirectInput(body: unknown): NormalizeResult {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return invalid('Invalid redirect: expected an object with source and destination.');
  }

  const { source, destination, permanent } = body as Record<string, unknown>;

  for (const [field, value] of [
    ['source', source],
    ['destination', destination],
  ] as const) {
    if (typeof value !== 'string' || value.trim() === '') {
      return invalid(`Invalid redirect: '${field}' is required.`, field);
    }
    if (value.trim().length > MAX_URL_LENGTH) {
      return invalid(
        `Invalid redirect: '${field}' is longer than ${MAX_URL_LENGTH} characters.`,
        field
      );
    }
  }

  const parsedPermanent = parsePermanent(permanent);
  if (parsedPermanent === undefined) {
    return invalid("Invalid redirect: 'permanent' must be true or false.", 'permanent');
  }

  return {
    ok: true,
    data: {
      source: (source as string).trim(),
      destination: (destination as string).trim(),
      permanent: parsedPermanent,
    },
  };
}
