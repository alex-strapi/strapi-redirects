import { describe, expect, it } from 'vitest';
import { MAX_URL_LENGTH, normalizeRedirectInput, parsePermanent } from './redirectInput';

describe('parsePermanent', () => {
  it.each([
    [true, true],
    [false, false],
    [undefined, false],
    [null, false],
    ['true', true],
    ['TRUE ', true],
    ['yes', true],
    ['1', true],
    ['permanent', true],
    ['301', true],
    ['308', true],
    [301, true],
    ['false', false],
    ['no', false],
    ['0', false],
    ['temporary', false],
    ['302', false],
    ['307', false],
    ['', false],
    [302, false],
  ])('reads %j as %j', (input, expected) => {
    expect(parsePermanent(input)).toBe(expected);
  });

  it.each(['maybe', 404, {}, []])('rejects %j', (input) => {
    expect(parsePermanent(input)).toBeUndefined();
  });
});

describe('normalizeRedirectInput', () => {
  it('trims values and keeps only known fields', () => {
    const result = normalizeRedirectInput({
      source: '  /old ',
      destination: ' /new',
      permanent: 'true',
      id: 99,
      createdBy: 1,
    });

    expect(result).toEqual({
      ok: true,
      data: { source: '/old', destination: '/new', permanent: true },
    });
  });

  it('defaults permanent to false', () => {
    expect(normalizeRedirectInput({ source: '/a', destination: '/b' }).data?.permanent).toBe(false);
  });

  it.each([null, undefined, 'text', 42, ['/a', '/b']])('rejects a non-object body: %j', (body) => {
    expect(normalizeRedirectInput(body).ok).toBe(false);
  });

  it('requires source', () => {
    const result = normalizeRedirectInput({ destination: '/b' });
    expect(result.ok).toBe(false);
    expect(result.details?.field).toBe('source');
  });

  it('rejects blank destination', () => {
    const result = normalizeRedirectInput({ source: '/a', destination: '   ' });
    expect(result.ok).toBe(false);
    expect(result.details?.field).toBe('destination');
  });

  it('rejects non-string values', () => {
    expect(normalizeRedirectInput({ source: { $gt: '' }, destination: '/b' }).ok).toBe(false);
    expect(normalizeRedirectInput({ source: '/a', destination: 5 }).ok).toBe(false);
  });

  it('rejects over-long URLs', () => {
    const result = normalizeRedirectInput({
      source: `/${'a'.repeat(MAX_URL_LENGTH)}`,
      destination: '/b',
    });
    expect(result.ok).toBe(false);
  });

  it('rejects an unreadable permanent value', () => {
    const result = normalizeRedirectInput({ source: '/a', destination: '/b', permanent: 'sure' });
    expect(result.ok).toBe(false);
    expect(result.details?.field).toBe('permanent');
  });
});
