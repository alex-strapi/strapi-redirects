import { describe, expect, it } from 'vitest';
import { formatUrlPattern, getLocaleFromSearch } from './urlPattern';

describe('formatUrlPattern', () => {
  it('defaults to /[field]', () => {
    expect(formatUrlPattern(undefined, 'my-post')).toBe('/my-post');
    expect(formatUrlPattern('', 'my-post')).toBe('/my-post');
  });

  it('fills in a prefix pattern', () => {
    expect(formatUrlPattern('/blog/[field]', 'my-post')).toBe('/blog/my-post');
  });

  it('fills in the locale', () => {
    expect(formatUrlPattern('/[locale]/news/[field]', 'hello', 'fr')).toBe('/fr/news/hello');
  });

  it('drops an empty locale segment', () => {
    expect(formatUrlPattern('/[locale]/[field]', 'hello')).toBe('/hello');
  });

  it('does not double up slashes from the field value', () => {
    expect(formatUrlPattern('/blog/[field]', '/my-post')).toBe('/blog/my-post');
  });

  it('adds a leading slash to relative patterns', () => {
    expect(formatUrlPattern('blog/[field]', 'x')).toBe('/blog/x');
  });

  it('keeps absolute URLs intact', () => {
    expect(formatUrlPattern('https://example.com/[locale]/[field]', 'x', 'en')).toBe(
      'https://example.com/en/x'
    );
  });
});

describe('getLocaleFromSearch', () => {
  it('reads the i18n locale from the Content Manager URL', () => {
    expect(getLocaleFromSearch('?plugins%5Bi18n%5D%5Blocale%5D=de')).toBe('de');
    expect(getLocaleFromSearch('?plugins[i18n][locale]=fr')).toBe('fr');
  });

  it('returns an empty string when there is no locale', () => {
    expect(getLocaleFromSearch('')).toBe('');
  });
});
