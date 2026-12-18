export const DEFAULT_URL_PATTERN = '/[field]';

/**
 * Build a URL from a pattern such as `/blog/[field]` or `/[locale]/[field]`.
 *
 * When there's no locale, the `[locale]` segment is dropped rather than leaving an empty
 * segment behind, so `/[locale]/[field]` becomes `/my-slug`.
 */
export function formatUrlPattern(
  pattern: string | undefined,
  fieldValue: string,
  locale = ''
): string {
  const template = pattern && pattern.trim() !== '' ? pattern.trim() : DEFAULT_URL_PATTERN;
  const value = String(fieldValue ?? '').replace(/^\/+/, '');

  let url = template.split('[field]').join(value).split('[locale]').join(locale);

  // Absolute URLs keep their protocol's double slash; elsewhere collapse repeated slashes.
  const protocolMatch = url.match(/^[a-z][a-z0-9+.-]*:\/\//i);
  const protocol = protocolMatch ? protocolMatch[0] : '';
  url = protocol + url.slice(protocol.length).replace(/\/{2,}/g, '/');

  if (!protocol && !url.startsWith('/')) {
    url = `/${url}`;
  }

  return url;
}

/**
 * Read the current locale from the Content Manager URL (`?plugins[i18n][locale]=fr`).
 */
export function getLocaleFromSearch(search: string): string {
  const params = new URLSearchParams(search);
  return params.get('plugins[i18n][locale]') || '';
}
