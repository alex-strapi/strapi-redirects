import type { Core } from '@strapi/types';

export default ({ strapi }: { strapi: Core.Strapi }) => {
  const service = () => strapi.plugin('redirects').service('settingsService');

  return {
    async getContentTypes(ctx: any) {
      try {
        ctx.body = await service().getContentTypes();
      } catch (error) {
        strapi.log.error('[redirects] Error fetching content types', error);
        return ctx.internalServerError('Failed to fetch content types');
      }
    },

    async getSettings(ctx: any) {
      try {
        ctx.body = await service().getSettings();
      } catch (error) {
        strapi.log.error('[redirects] Error fetching settings', error);
        return ctx.internalServerError('Failed to fetch settings.');
      }
    },

    async updateSettings(ctx: any) {
      const { uid, ...changes } = ctx.request.body ?? {};

      if (!uid || typeof uid !== 'string') {
        return ctx.badRequest('UID is required');
      }

      if (!strapi.contentTypes[uid as keyof typeof strapi.contentTypes]) {
        return ctx.badRequest(`Unknown content type: ${uid}`);
      }

      try {
        ctx.body = await service().updateSetting(uid, changes);
      } catch (error) {
        strapi.log.error('[redirects] Error updating settings', error);
        return ctx.internalServerError('Failed to update settings.');
      }
    },
  };
};
