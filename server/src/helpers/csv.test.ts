import { describe, expect, it } from 'vitest';
import { escapeCsvValue, redirectsToCsv } from './csv';

describe('escapeCsvValue', () => {
  it('leaves plain values alone', () => {
    expect(escapeCsvValue('/old-page')).toBe('/old-page');
  });

  it('quotes values with commas, quotes or newlines', () => {
    expect(escapeCsvValue('/a,b')).toBe('"/a,b"');
    expect(escapeCsvValue('/say "hi"')).toBe('"/say ""hi"""');
    expect(escapeCsvValue('/a\nb')).toBe('"/a\nb"');
  });

  it.each(['=HYPERLINK("x")', '+1', '-1', '@SUM(A1)'])(
    'neutralises spreadsheet formulas: %s',
    (value) => {
      expect(escapeCsvValue(value).replace(/^"/, '').startsWith("'")).toBe(true);
    }
  );

  it('handles empty values', () => {
    expect(escapeCsvValue(undefined)).toBe('');
    expect(escapeCsvValue(null)).toBe('');
  });
});

describe('redirectsToCsv', () => {
  it('writes a header and one line per redirect', () => {
    const csv = redirectsToCsv([
      { source: '/a', destination: '/b', permanent: true },
      { source: '/c', destination: 'https://example.com/?x=1,2', permanent: false },
    ]);

    expect(csv).toBe(
      'source,destination,permanent\n/a,/b,true\n/c,"https://example.com/?x=1,2",false\n'
    );
  });

  it('writes just the header when there are no redirects', () => {
    expect(redirectsToCsv([])).toBe('source,destination,permanent\n');
  });
});
