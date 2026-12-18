import type { Core } from '@strapi/types';
import { ContentType, LifecycleSetting } from '../../../../types/redirectPluginTypes';

export const DEFAULT_URL_PATTERN = '/[field]';
const FIELD_TYPES = ['string', 'uid'];
// Attributes Strapi adds itself, which are never an entry's URL.
const IGNORED_FIELDS = ['locale'];

/**
 * Keep only the setting keys the plugin knows about, with the right types.
 */
export function sanitizeSettingChanges(
  changes: Record<string, unknown>
): Partial<LifecycleSetting> {
  const clean: Partial<LifecycleSetting> = {};

  if (typeof changes.enabled === 'boolean') clean.enabled = changes.enabled;
  if (typeof changes.field === 'string') clean.field = changes.field.trim();
  if (typeof changes.pattern === 'string') {
    const pattern = changes.pattern.trim();
    clean.pattern = pattern === '' ? DEFAULT_URL_PATTERN : pattern.slice(0, 500);
  }

  return clean;
}

export default ({ strapi }: { strapi: Core.Strapi }) => {
  const STORE_KEY = 'lifecycle-settings';
  const pluginStore = strapi.store({
    type: 'plugin',
    name: 'redirects',
  });

  return {
    async getSettings(): Promise<LifecycleSetting[]> {
      try {
        const settings = (await pluginStore.get({ key: STORE_KEY })) as unknown;
        const list = Array.isArray(settings)
          ? settings
          : Object.entries((settings as Record<string, object>) || {}).map(([uid, value]) => ({
              uid,
              ...value,
            }));

        return list.map((item: any) => ({
          uid: item.uid,
          enabled: Boolean(item.enabled),
          field: item.field || '',
          pattern: item.pattern || DEFAULT_URL_PATTERN,
        }));
      } catch (error) {
        strapi.log.error('[redirects] Error fetching settings', error);
        return [];
      }
    },

    async updateSetting(uid: string, changes: Record<string, unknown>) {
      if (!strapi.contentTypes[uid as keyof typeof strapi.contentTypes]) {
        throw new Error(`Unknown content type: ${uid}`);
      }

      const clean = sanitizeSettingChanges(changes);
      const settings = await this.getSettings();
      const index = settings.findIndex((item) => item.uid === uid);

      if (index !== -1) {
        settings[index] = { ...settings[index], ...clean };
      } else {
        settings.push({ uid, enabled: false, field: '', pattern: DEFAULT_URL_PATTERN, ...clean });
      }

      await pluginStore.set({ key: STORE_KEY, value: settings });
      return settings;
    },

    async getContentTypes(): Promise<ContentType[]> {
      const result: ContentType[] = [];

      Object.entries(strapi.contentTypes).forEach(([uid, contentType]) => {
        if (!uid.startsWith('api::')) return;

        const fields = Object.entries(contentType.attributes)
          .filter(
            ([name, attr]: [string, any]) =>
              FIELD_TYPES.includes(attr.type) && !IGNORED_FIELDS.includes(name)
          )
          .map(([name]) => ({ name }));

        if (fields.length > 0) {
          result.push({
            uid,
            info: contentType.info,
            fields,
            localized: Boolean((contentType as any).pluginOptions?.i18n?.localized),
          });
        }
      });

      return result.sort((a, b) =>
        (a.info?.displayName || a.uid).localeCompare(b.info?.displayName || b.uid)
      );
    },
  };
};
