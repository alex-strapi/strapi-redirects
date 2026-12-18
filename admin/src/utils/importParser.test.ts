import { describe, expect, it } from 'vitest';
import { CsvImportError, parseAndValidateCSV } from './importParser';

describe('parseAndValidateCSV', () => {
  it('parses a simple file', async () => {
    const rows = await parseAndValidateCSV(
      'source,destination,permanent\n/a,/b,true\n/c,/d,false\n'
    );

    expect(rows).toEqual([
      {
        source: '/a',
        destination: '/b',
        permanent: true,
        status: 'VALID',
        details: { type: 'NEW' },
      },
      {
        source: '/c',
        destination: '/d',
        permanent: false,
        status: 'VALID',
        details: { type: 'NEW' },
      },
    ]);
  });

  it('accepts other ways of writing permanent, and case-insensitive headers', async () => {
    const rows = await parseAndValidateCSV(
      'Source,Destination,Permanent\n/a,/b,yes\n/c,/d,302\n/e,/f,Permanent\n'
    );
    expect(rows.map((r) => r.permanent)).toEqual([true, false, true]);
  });

  it('defaults permanent to false when the column is missing', async () => {
    const rows = await parseAndValidateCSV('source,destination\n/a,/b\n');
    expect(rows[0]).toMatchObject({ permanent: false, status: 'VALID' });
  });

  it('strips a byte-order mark and whitespace', async () => {
    const rows = await parseAndValidateCSV('﻿source,destination\n  /a , /b \n');
    expect(rows[0]).toMatchObject({ source: '/a', destination: '/b' });
  });

  it('handles quoted values with commas', async () => {
    const rows = await parseAndValidateCSV('source,destination\n/a,"https://x.com/?q=1,2"\n');
    expect(rows[0].destination).toBe('https://x.com/?q=1,2');
  });

  it('flags self-redirects, duplicates and loops', async () => {
    const rows = await parseAndValidateCSV(
      'source,destination\n/same,/same\n/a,/b\n/a,/c\n/x,/y\n/y,/x\n'
    );

    expect(rows.map((r) => [r.status, r.details.type])).toEqual([
      ['INVALID', 'LOOP_DETECTED'],
      ['VALID', 'NEW'],
      ['INVALID', 'DUPLICATE'],
      ['INVALID', 'LOOP_DETECTED'],
      ['INVALID', 'LOOP_DETECTED'],
    ]);
  });

  it('flags rows with missing values or an unreadable permanent value', async () => {
    const rows = await parseAndValidateCSV(
      'source,destination,permanent\n,/b,true\n/a,/b,sometimes\n'
    );
    expect(rows.map((r) => r.status)).toEqual(['INVALID', 'INVALID']);
    expect(rows[0].reason).toMatch(/source/);
    expect(rows[1].reason).toMatch(/permanent/);
  });

  it('rejects a file without the required columns', async () => {
    await expect(parseAndValidateCSV('from,to\n/a,/b\n')).rejects.toBeInstanceOf(CsvImportError);
    await expect(parseAndValidateCSV('from,to\n/a,/b\n')).rejects.toThrow(
      /'source' and 'destination'/
    );
  });

  it('rejects an empty file', async () => {
    await expect(parseAndValidateCSV('source,destination\n')).rejects.toThrow(/no redirects/);
  });
});
