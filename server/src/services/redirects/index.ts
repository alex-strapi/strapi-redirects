import { factories } from '@strapi/strapi';
import type { Core } from '@strapi/types';

import { validateRedirect } from '../../helpers/redirectValidationHelper';
import { importRedirects, ImportOptions } from '../../helpers/importRedirects';
import { redirectsToCsv } from '../../helpers/csv';
import {
  RedirectInput,
  ImportResult,
  FindAllResponse,
  FindAllParams,
} from '../../../../types/redirectPluginTypes';

const UID = 'plugin::redirects.redirect';

export const DEFAULT_PAGE_SIZE = 10;
export const MAX_PAGE_SIZE = 500;

const toPositiveInt = (value: unknown, fallback: number) => {
  const parsed = parseInt(String(value ?? ''), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

export default factories.createCoreService(UID, ({ strapi }: { strapi: Core.Strapi }) => ({
  async findOne(id: string) {
    return strapi.documents(UID).findOne({ documentId: id });
  },

  async findAll(params: FindAllParams = {}): Promise<FindAllResponse> {
    const { sort = 'createdAt:desc', filters = {}, pagination = {} } = params;

    const page = toPositiveInt(pagination.page, 1);
    const pageSize = Math.min(toPositiveInt(pagination.pageSize, DEFAULT_PAGE_SIZE), MAX_PAGE_SIZE);

    const [redirects, total] = await Promise.all([
      strapi.documents(UID).findMany({
        filters,
        sort,
        start: (page - 1) * pageSize,
        limit: pageSize,
      } as any),
      strapi.documents(UID).count({ filters } as any),
    ]);

    return {
      redirects: redirects as any,
      meta: {
        pagination: {
          page,
          pageSize,
          pageCount: Math.max(1, Math.ceil(total / pageSize)),
          total,
        },
      },
    };
  },

  async create(redirect: RedirectInput) {
    return strapi.documents(UID).create({ data: redirect } as any);
  },

  /**
   * Validates before saving, so callers outside the plugin's controller can't store a
   * duplicate or a loop either.
   */
  async update(id: string, redirectData: RedirectInput) {
    const validity = await validateRedirect(redirectData, id);

    if (!validity.ok) {
      const error: Error & { details?: unknown } = new Error(validity.errorMessage);
      error.name = 'ValidationError';
      error.details = validity.details;
      throw error;
    }

    return strapi.documents(UID).update({ documentId: id, data: redirectData } as any);
  },

  async delete(documentId: string) {
    return strapi.documents(UID).delete({ documentId });
  },

  async import(rows: unknown[], options: ImportOptions = {}): Promise<ImportResult[]> {
    return importRedirects(rows, options);
  },

  async exportCsv(): Promise<string> {
    const redirects = await strapi.documents(UID).findMany({
      sort: 'source:asc',
      limit: -1,
    } as any);

    return redirectsToCsv(redirects as unknown as RedirectInput[]);
  },
}));
