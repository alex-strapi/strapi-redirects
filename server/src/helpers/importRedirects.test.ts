import { describe, expect, it } from 'vitest';
import { installFakeStrapi } from '../__tests__/fakeStrapi';
import { importRedirects } from './importRedirects';

describe('importRedirects', () => {
  it('creates new redirects', async () => {
    const { store } = installFakeStrapi();
    const results = await importRedirects([
      { source: '/a', destination: '/b', permanent: true },
      { source: '/c', destination: '/d', permanent: 'false' },
    ]);

    expect(results.map((r) => r.status)).toEqual(['CREATED', 'CREATED']);
    expect(store).toHaveLength(2);
    expect(store[1].permanent).toBe(false);
  });

  it('rejects an existing source as a duplicate by default', async () => {
    const { store } = installFakeStrapi([{ source: '/a', destination: '/old', permanent: false }]);
    const [result] = await importRedirects([
      { source: '/a', destination: '/new', permanent: true },
    ]);

    expect(result.status).toBe('INVALID');
    expect(result.details?.type).toBe('DUPLICATE');
    expect(store[0].destination).toBe('/old');
  });

  it('updates an existing source when overwrite is on', async () => {
    const { store } = installFakeStrapi([{ source: '/a', destination: '/old', permanent: false }]);
    const [result] = await importRedirects(
      [{ source: '/a', destination: '/new', permanent: true }],
      { overwrite: true }
    );

    expect(result.status).toBe('UPDATED');
    expect(store).toHaveLength(1);
    expect(store[0]).toMatchObject({ destination: '/new', permanent: true });
  });

  it('still blocks loops when overwriting', async () => {
    const { store } = installFakeStrapi([
      { source: '/a', destination: '/x', permanent: true },
      { source: '/b', destination: '/a', permanent: true },
    ]);
    const [result] = await importRedirects([{ source: '/a', destination: '/b' }], {
      overwrite: true,
    });

    expect(result.status).toBe('INVALID');
    expect(result.details?.type).toBe('LOOP');
    expect(store[0].destination).toBe('/x');
  });

  it('checks each row against the rows imported before it', async () => {
    installFakeStrapi();
    const results = await importRedirects([
      { source: '/a', destination: '/b' },
      { source: '/b', destination: '/a' },
      { source: '/a', destination: '/c' },
    ]);

    expect(results.map((r) => r.status)).toEqual(['CREATED', 'INVALID', 'INVALID']);
    expect(results[1].details?.type).toBe('LOOP');
    expect(results[2].details?.type).toBe('DUPLICATE');
  });

  it('reports malformed rows without stopping the import', async () => {
    const { store } = installFakeStrapi();
    const results = await importRedirects([
      null,
      { source: '', destination: '/b' },
      { source: '/a', destination: '/b', permanent: 'sometimes' },
      { source: '/ok', destination: '/fine' },
    ]);

    expect(results.map((r) => r.status)).toEqual(['INVALID', 'INVALID', 'INVALID', 'CREATED']);
    expect(store).toHaveLength(1);
  });

  it('never stores unknown fields', async () => {
    const { store } = installFakeStrapi();
    await importRedirects([{ source: '/a', destination: '/b', documentId: 'hijack', extra: 1 }]);

    expect(store[0]).toEqual({
      documentId: expect.not.stringMatching('hijack'),
      source: '/a',
      destination: '/b',
      permanent: false,
    });
  });

  it('marks a row as ERROR when the database throws', async () => {
    const fake = installFakeStrapi();
    const documents = fake.strapi.documents();
    documents.create = async () => {
      throw new Error('db down');
    };
    (globalThis as any).strapi.documents = () => documents;

    const [result] = await importRedirects([{ source: '/a', destination: '/b' }]);
    expect(result).toMatchObject({ status: 'ERROR', error: 'db down' });
  });
});
