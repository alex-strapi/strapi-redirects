import type { Core } from '@strapi/types';
import { validateRedirect } from '../../helpers/redirectValidationHelper';
import { normalizeRedirectInput } from '../../helpers/redirectInput';

export const MAX_IMPORT_ROWS = 10000;

export default ({ strapi }: { strapi: Core.Strapi }) => {
  const service = () => strapi.plugin('redirects').service('redirectService');

  const handleError = (ctx: any, error: unknown, message = 'An error occurred') => {
    strapi.log.error(`[redirects] ${message}`, error);
    return ctx.internalServerError(message);
  };

  return {
    async findOne(ctx: any) {
      const { id } = ctx.params;
      try {
        const redirect = await service().findOne(id);
        if (!redirect) return ctx.notFound('Redirect not found.');
        ctx.body = redirect;
      } catch (error) {
        return handleError(ctx, error, 'Failed to fetch redirect.');
      }
    },

    async findAll(ctx: any) {
      try {
        const { sort, filters, pagination } = ctx.query;
        ctx.body = await service().findAll({ sort, filters, pagination });
      } catch (error) {
        return handleError(ctx, error, 'Failed to fetch redirects.');
      }
    },

    async create(ctx: any) {
      try {
        const input = normalizeRedirectInput(ctx.request.body);
        if (!input.ok) return ctx.badRequest(input.errorMessage, input.details);

        const validity = await validateRedirect(input.data);
        if (!validity.ok) return ctx.badRequest(validity.errorMessage, validity.details);

        ctx.body = await service().create(input.data);
      } catch (error) {
        return handleError(ctx, error, 'Failed to create redirect.');
      }
    },

    async update(ctx: any) {
      const { id } = ctx.params;
      try {
        const input = normalizeRedirectInput(ctx.request.body);
        if (!input.ok) return ctx.badRequest(input.errorMessage, input.details);

        const existing = await service().findOne(id);
        if (!existing) return ctx.notFound('Redirect not found.');

        const validity = await validateRedirect(input.data, id);
        if (!validity.ok) return ctx.badRequest(validity.errorMessage, validity.details);

        ctx.body = await service().update(id, input.data);
      } catch (error) {
        return handleError(ctx, error, 'Failed to update redirect.');
      }
    },

    async delete(ctx: any) {
      const { documentId } = ctx.params;
      try {
        const existing = await service().findOne(documentId);
        if (!existing) return ctx.notFound('Redirect not found.');

        await service().delete(documentId);
        ctx.body = existing;
      } catch (error) {
        return handleError(ctx, error, 'Failed to delete redirect.');
      }
    },

    /**
     * Accepts either a plain array of redirects (the original format) or
     * `{ redirects: [...], overwrite: boolean }`.
     */
    async import(ctx: any) {
      try {
        const body = ctx.request.body;
        const rows = Array.isArray(body) ? body : body?.redirects;
        const overwrite = !Array.isArray(body) && body?.overwrite === true;

        if (!Array.isArray(rows)) return ctx.badRequest('Invalid data provided for import.');
        if (rows.length > MAX_IMPORT_ROWS) {
          return ctx.badRequest(`Too many rows: import at most ${MAX_IMPORT_ROWS} at a time.`);
        }

        ctx.body = await service().import(rows, { overwrite });
      } catch (error) {
        return handleError(ctx, error, 'Failed to import redirects.');
      }
    },

    /**
     * Returns `{ filename, csv }` as JSON rather than a raw CSV download, because older Strapi 5
     * admin fetch clients can only parse JSON responses. The admin panel turns it into a file.
     */
    async export(ctx: any) {
      try {
        const csv = await service().exportCsv();
        const date = new Date().toISOString().slice(0, 10);
        ctx.body = { filename: `redirects-${date}.csv`, csv };
      } catch (error) {
        return handleError(ctx, error, 'Failed to export redirects.');
      }
    },
  };
};
