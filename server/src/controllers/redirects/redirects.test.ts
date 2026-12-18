import { beforeEach, describe, expect, it } from 'vitest';
import { installFakeStrapi } from '../../__tests__/fakeStrapi';
import { importRedirects } from '../../helpers/importRedirects';
import { redirectsToCsv } from '../../helpers/csv';
import controllerFactory, { MAX_IMPORT_ROWS } from './index';

/** A Koa-like context that records what the controller responded with. */
const createCtx = ({
  params = {},
  query = {},
  body,
}: {
  params?: any;
  query?: any;
  body?: any;
}) => {
  const ctx: any = {
    params,
    query,
    request: { body },
    status: 200,
    body: undefined,
  };
  const fail = (status: number) => (message: string, details?: unknown) => {
    ctx.status = status;
    ctx.body = { error: { message, details } };
    return ctx;
  };
  ctx.badRequest = fail(400);
  ctx.notFound = fail(404);
  ctx.internalServerError = fail(500);
  return ctx;
};

const setup = (initial: Parameters<typeof installFakeStrapi>[0] = []) => {
  const fake = installFakeStrapi(initial);
  const documents = fake.strapi.documents();

  // The real service is a thin wrapper around the document service; mirror it here so the
  // controller can be tested without booting Strapi.
  const service = {
    findOne: (id: string) => documents.findOne({ documentId: id }),
    findAll: async () => ({ redirects: await documents.findMany(), meta: {} }),
    create: (data: any) => documents.create({ data }),
    update: (id: string, data: any) => documents.update({ documentId: id, data }),
    delete: (documentId: string) => documents.delete({ documentId }),
    import: (rows: unknown[], options: any) => importRedirects(rows, options),
    exportCsv: async () => redirectsToCsv(await documents.findMany()),
  };

  const strapi: any = {
    ...fake.strapi,
    plugin: () => ({ service: () => service }),
  };

  return { controller: controllerFactory({ strapi }), store: fake.store };
};

describe('redirects controller', () => {
  let env: ReturnType<typeof setup>;

  beforeEach(() => {
    env = setup([{ source: '/existing', destination: '/target', permanent: true }]);
  });

  describe('create', () => {
    it('creates a redirect and ignores unknown fields', async () => {
      const ctx = createCtx({
        body: { source: ' /new ', destination: '/dest', permanent: true, documentId: 'x' },
      });
      await env.controller.create(ctx);

      expect(ctx.status).toBe(200);
      expect(env.store.at(-1)).toMatchObject({ source: '/new', destination: '/dest' });
      expect(env.store.at(-1)?.documentId).not.toBe('x');
    });

    it('returns 400 for a missing destination', async () => {
      const ctx = createCtx({ body: { source: '/a' } });
      await env.controller.create(ctx);

      expect(ctx.status).toBe(400);
      expect(ctx.body.error.details).toMatchObject({ type: 'INVALID', field: 'destination' });
    });

    it('returns 400 for a duplicate source', async () => {
      const ctx = createCtx({ body: { source: '/existing', destination: '/other' } });
      await env.controller.create(ctx);

      expect(ctx.status).toBe(400);
      expect(ctx.body.error.details.type).toBe('DUPLICATE');
    });

    it('returns 400 for a loop', async () => {
      const ctx = createCtx({ body: { source: '/target', destination: '/existing' } });
      await env.controller.create(ctx);

      expect(ctx.status).toBe(400);
      expect(ctx.body.error.details.type).toBe('LOOP');
    });
  });

  describe('update', () => {
    it('updates an existing redirect', async () => {
      const ctx = createCtx({
        params: { id: env.store[0].documentId },
        body: { source: '/existing', destination: '/elsewhere', permanent: false },
      });
      await env.controller.update(ctx);

      expect(ctx.status).toBe(200);
      expect(env.store[0]).toMatchObject({ destination: '/elsewhere', permanent: false });
    });

    it('returns 404 for an unknown redirect', async () => {
      const ctx = createCtx({ params: { id: 'nope' }, body: { source: '/a', destination: '/b' } });
      await env.controller.update(ctx);
      expect(ctx.status).toBe(404);
    });
  });

  describe('delete', () => {
    it('deletes and returns the redirect', async () => {
      const ctx = createCtx({ params: { documentId: env.store[0].documentId } });
      await env.controller.delete(ctx);

      expect(ctx.status).toBe(200);
      expect(ctx.body).toMatchObject({ source: '/existing' });
      expect(env.store).toHaveLength(0);
    });

    it('returns 404 for an unknown redirect', async () => {
      const ctx = createCtx({ params: { documentId: 'nope' } });
      await env.controller.delete(ctx);
      expect(ctx.status).toBe(404);
    });
  });

  describe('import', () => {
    it('accepts the original plain-array format', async () => {
      const ctx = createCtx({ body: [{ source: '/a', destination: '/b' }] });
      await env.controller.import(ctx);

      expect(ctx.body.map((r: any) => r.status)).toEqual(['CREATED']);
    });

    it('accepts { redirects, overwrite }', async () => {
      const ctx = createCtx({
        body: { redirects: [{ source: '/existing', destination: '/new-target' }], overwrite: true },
      });
      await env.controller.import(ctx);

      expect(ctx.body.map((r: any) => r.status)).toEqual(['UPDATED']);
      expect(env.store[0].destination).toBe('/new-target');
    });

    it('only overwrites when overwrite is exactly true', async () => {
      const ctx = createCtx({
        body: { redirects: [{ source: '/existing', destination: '/x' }], overwrite: 'yes' },
      });
      await env.controller.import(ctx);
      expect(ctx.body[0].status).toBe('INVALID');
    });

    it('rejects a body that is not a list of redirects', async () => {
      const ctx = createCtx({ body: { source: '/a' } });
      await env.controller.import(ctx);
      expect(ctx.status).toBe(400);
    });

    it('rejects too many rows', async () => {
      const rows = Array.from({ length: MAX_IMPORT_ROWS + 1 }, (_, i) => ({
        source: `/${i}`,
        destination: '/x',
      }));
      const ctx = createCtx({ body: rows });
      await env.controller.import(ctx);
      expect(ctx.status).toBe(400);
    });
  });

  describe('export', () => {
    it('returns the CSV and a dated filename', async () => {
      const ctx = createCtx({});
      await env.controller.export(ctx);

      expect(ctx.body.filename).toMatch(/^redirects-\d{4}-\d{2}-\d{2}\.csv$/);
      expect(ctx.body.csv).toBe('source,destination,permanent\n/existing,/target,true\n');
    });
  });
});
