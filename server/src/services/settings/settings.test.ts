import { describe, expect, it } from 'vitest';
import settingsService, { DEFAULT_URL_PATTERN, sanitizeSettingChanges } from './index';

const createStrapi = (stored: unknown = null) => {
  let value = stored;
  return {
    store: () => ({
      get: async () => value,
      set: async ({ value: next }: { value: unknown }) => {
        value = next;
      },
    }),
    contentTypes: {
      'api::article.article': {
        info: { displayName: 'Article' },
        attributes: {
          title: { type: 'string' },
          slug: { type: 'uid' },
          body: { type: 'blocks' },
          locale: { type: 'string' },
        },
        pluginOptions: { i18n: { localized: true } },
      },
      'api::tag.tag': { info: { displayName: 'Tag' }, attributes: { count: { type: 'integer' } } },
      'plugin::users-permissions.user': {
        info: { displayName: 'User' },
        attributes: { username: { type: 'string' } },
      },
    },
    log: { error: () => {} },
    get stored() {
      return value;
    },
  };
};

describe('sanitizeSettingChanges', () => {
  it('keeps known keys with the right types', () => {
    expect(
      sanitizeSettingChanges({ enabled: true, field: ' slug ', pattern: '/blog/[field]', evil: 1 })
    ).toEqual({ enabled: true, field: 'slug', pattern: '/blog/[field]' });
  });

  it('drops wrongly typed values', () => {
    expect(sanitizeSettingChanges({ enabled: 'yes', field: 3, pattern: {} })).toEqual({});
  });

  it('falls back to the default pattern when blank', () => {
    expect(sanitizeSettingChanges({ pattern: '  ' })).toEqual({ pattern: DEFAULT_URL_PATTERN });
  });
});

describe('settings service', () => {
  it('lists api content types that have a string or uid field', async () => {
    const service = settingsService({ strapi: createStrapi() as any });
    const types = await service.getContentTypes();

    expect(types).toEqual([
      {
        uid: 'api::article.article',
        info: { displayName: 'Article' },
        fields: [{ name: 'title' }, { name: 'slug' }],
        localized: true,
      },
    ]);
  });

  it('reads settings saved by older versions as an object keyed by uid', async () => {
    const strapi = createStrapi({ 'api::article.article': { enabled: true, field: 'slug' } });
    const service = settingsService({ strapi: strapi as any });

    expect(await service.getSettings()).toEqual([
      { uid: 'api::article.article', enabled: true, field: 'slug', pattern: DEFAULT_URL_PATTERN },
    ]);
  });

  it('adds and then updates a setting', async () => {
    const strapi = createStrapi();
    const service = settingsService({ strapi: strapi as any });

    await service.updateSetting('api::article.article', { enabled: true, field: 'slug' });
    await service.updateSetting('api::article.article', { pattern: '/blog/[field]' });

    expect(strapi.stored).toEqual([
      { uid: 'api::article.article', enabled: true, field: 'slug', pattern: '/blog/[field]' },
    ]);
  });

  it('refuses settings for unknown content types', async () => {
    const service = settingsService({ strapi: createStrapi() as any });
    await expect(service.updateSetting('api::nope.nope', { enabled: true })).rejects.toThrow();
  });
});
