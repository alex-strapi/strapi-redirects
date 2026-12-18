import { describe, expect, it } from 'vitest';
import { installFakeStrapi } from '../__tests__/fakeStrapi';
import { validateRedirect } from './redirectValidationHelper';

describe('validateRedirect', () => {
  it('accepts a new, unrelated redirect', async () => {
    installFakeStrapi([{ source: '/a', destination: '/b', permanent: true }]);
    await expect(validateRedirect({ source: '/x', destination: '/y' })).resolves.toEqual({
      ok: true,
    });
  });

  it('rejects source equal to destination', async () => {
    installFakeStrapi();
    const result = await validateRedirect({ source: '/a', destination: '/a' });
    expect(result.ok).toBe(false);
    expect(result.details?.type).toBe('LOOP');
  });

  it('rejects a duplicate source', async () => {
    installFakeStrapi([{ source: '/a', destination: '/b', permanent: true }]);
    const result = await validateRedirect({ source: '/a', destination: '/c' });
    expect(result.ok).toBe(false);
    expect(result.details?.type).toBe('DUPLICATE');
  });

  it('allows a redirect to keep its own source when updated', async () => {
    const { store } = installFakeStrapi([{ source: '/a', destination: '/b', permanent: true }]);
    const result = await validateRedirect({ source: '/a', destination: '/c' }, store[0].documentId);
    expect(result.ok).toBe(true);
  });

  it('detects a direct loop (A→B when B→A exists)', async () => {
    installFakeStrapi([{ source: '/b', destination: '/a', permanent: true }]);
    const result = await validateRedirect({ source: '/a', destination: '/b' });
    expect(result.ok).toBe(false);
    expect(result.details?.type).toBe('LOOP');
  });

  it('detects a loop through a chain (A→B, B→C, C→A)', async () => {
    installFakeStrapi([
      { source: '/b', destination: '/c', permanent: true },
      { source: '/c', destination: '/a', permanent: true },
    ]);
    const result = await validateRedirect({ source: '/a', destination: '/b' });
    expect(result.details?.type).toBe('LOOP');
  });

  it('allows a chain that does not loop back', async () => {
    installFakeStrapi([
      { source: '/b', destination: '/c', permanent: true },
      { source: '/c', destination: '/d', permanent: true },
    ]);
    await expect(validateRedirect({ source: '/a', destination: '/b' })).resolves.toEqual({
      ok: true,
    });
  });

  it('terminates on an existing cycle that does not involve the new source', async () => {
    installFakeStrapi([
      { source: '/b', destination: '/c', permanent: true },
      { source: '/c', destination: '/b', permanent: true },
    ]);
    await expect(validateRedirect({ source: '/a', destination: '/b' })).resolves.toEqual({
      ok: true,
    });
  });

  it('ignores the redirect being updated when checking for loops', async () => {
    const { store } = installFakeStrapi([
      { source: '/a', destination: '/b', permanent: true },
      { source: '/b', destination: '/c', permanent: true },
    ]);
    // Changing /b → /c into /b → /a would loop with /a → /b...
    const looping = await validateRedirect(
      { source: '/b', destination: '/a' },
      store[1].documentId
    );
    expect(looping.details?.type).toBe('LOOP');
    // ...but pointing /a somewhere new is fine, even though the old /a → /b is still stored.
    const fine = await validateRedirect({ source: '/a', destination: '/d' }, store[0].documentId);
    expect(fine.ok).toBe(true);
  });
});
