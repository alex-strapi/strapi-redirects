import React, { useEffect, useState } from 'react';
import { useIntl } from 'react-intl';
import { Layouts, Page, useFetchClient, useNotification } from '@strapi/strapi/admin';
import {
  Box,
  Typography,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Switch,
  SingleSelect,
  SingleSelectOption,
  TextInput,
  Loader,
  Flex,
} from '@strapi/design-system';

import { PLUGIN_ID } from '../pluginId';
import { getTranslation } from '../utils/getTranslation';
import { DEFAULT_URL_PATTERN, formatUrlPattern } from '../utils/urlPattern';
import { LifecycleSetting, ContentType } from '../../../types/redirectPluginTypes';

const Settings: React.FC = () => {
  const { formatMessage } = useIntl();
  const { toggleNotification } = useNotification();
  const { get, post } = useFetchClient();

  const t = (id: string, defaultMessage: string, values?: Record<string, any>) =>
    formatMessage({ id: getTranslation(id), defaultMessage }, values);

  const [isLoading, setIsLoading] = useState(true);
  const [contentTypes, setContentTypes] = useState<ContentType[]>([]);
  const [settings, setSettings] = useState<Record<string, LifecycleSetting>>({});

  useEffect(() => {
    const load = async () => {
      try {
        const [typesRes, settingsRes] = await Promise.all([
          get<ContentType[]>(`/${PLUGIN_ID}/content-types`),
          get<LifecycleSetting[]>(`/${PLUGIN_ID}/settings`),
        ]);
        setContentTypes(Array.isArray(typesRes.data) ? typesRes.data : []);
        const list = Array.isArray(settingsRes.data) ? settingsRes.data : [];
        setSettings(Object.fromEntries(list.map((s) => [s.uid, s])));
      } catch (error) {
        toggleNotification({
          type: 'danger',
          message: t('notification.fetchError', 'Settings could not be loaded.'),
        });
      } finally {
        setIsLoading(false);
      }
    };
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const settingFor = (ct: ContentType): LifecycleSetting =>
    settings[ct.uid] ?? {
      uid: ct.uid,
      enabled: false,
      field: ct.fields.find((f) => f.name === 'slug')?.name ?? '',
      pattern: DEFAULT_URL_PATTERN,
    };

  const updateLocal = (ct: ContentType, changes: Partial<LifecycleSetting>) => {
    const next = { ...settingFor(ct), ...changes };
    setSettings((prev) => ({ ...prev, [ct.uid]: next }));
    return next;
  };

  const save = async (setting: LifecycleSetting) => {
    try {
      await post(`/${PLUGIN_ID}/settings`, {
        uid: setting.uid,
        enabled: setting.enabled,
        field: setting.field,
        pattern: setting.pattern || DEFAULT_URL_PATTERN,
      });
      toggleNotification({ type: 'success', message: t('settings.saved', 'Settings saved') });
    } catch (error) {
      toggleNotification({
        type: 'danger',
        message: t('settings.saveError', 'Settings could not be saved. Please try again.'),
      });
    }
  };

  return (
    <Page.Main>
      <Page.Title>{t('settings.title', 'Redirect Settings')}</Page.Title>
      <Layouts.Header
        title={t('settings.title', 'Redirect Settings')}
        subtitle={t(
          'settings.subtitle',
          "Suggest a redirect when an entry's URL field changes. Changes save automatically."
        )}
      />
      <Layouts.Content>
        {isLoading ? (
          <Flex justifyContent="center" padding={8}>
            <Loader>{t('loading', 'Loading...')}</Loader>
          </Flex>
        ) : contentTypes.length === 0 ? (
          <Box padding={6} background="neutral0" hasRadius shadow="tableShadow">
            <Typography textColor="neutral600">
              {t('settings.empty', 'No content types with a text or UID field were found.')}
            </Typography>
          </Box>
        ) : (
          <Table colCount={4} rowCount={contentTypes.length + 1}>
            <Thead>
              <Tr>
                <Th>
                  <Typography variant="sigma">
                    {t('settings.table.contentType', 'Content type')}
                  </Typography>
                </Th>
                <Th>
                  <Typography variant="sigma">
                    {t('settings.table.enabled', 'Suggest redirects')}
                  </Typography>
                </Th>
                <Th>
                  <Typography variant="sigma">{t('settings.table.field', 'URL field')}</Typography>
                </Th>
                <Th>
                  <Typography variant="sigma">
                    {t('settings.table.pattern', 'URL pattern')}
                  </Typography>
                </Th>
              </Tr>
            </Thead>
            <Tbody>
              {contentTypes.map((ct) => {
                const setting = settingFor(ct);
                const name = ct.info?.displayName || ct.uid;
                const example = formatUrlPattern(
                  setting.pattern,
                  'my-entry',
                  ct.localized ? 'en' : ''
                );

                return (
                  <Tr key={ct.uid}>
                    <Td>
                      <Flex direction="column" alignItems="flex-start">
                        <Typography fontWeight="semiBold">{name}</Typography>
                        <Typography variant="pi" textColor="neutral600">
                          {ct.uid}
                        </Typography>
                      </Flex>
                    </Td>
                    <Td>
                      <Switch
                        aria-label={`${t('settings.table.enabled', 'Suggest redirects')}: ${name}`}
                        checked={setting.enabled}
                        onCheckedChange={(checked: boolean) =>
                          save(updateLocal(ct, { enabled: checked }))
                        }
                      />
                    </Td>
                    <Td>
                      <SingleSelect
                        aria-label={`${t('settings.table.field', 'URL field')}: ${name}`}
                        placeholder={t('settings.field.placeholder', 'Select a field')}
                        value={setting.field}
                        onChange={(value: string | number) =>
                          save(updateLocal(ct, { field: String(value) }))
                        }
                        disabled={!setting.enabled}
                        size="S"
                      >
                        {ct.fields.map((field) => (
                          <SingleSelectOption key={field.name} value={field.name}>
                            {field.name}
                          </SingleSelectOption>
                        ))}
                      </SingleSelect>
                    </Td>
                    <Td style={{ minWidth: 260 }}>
                      <Flex direction="column" alignItems="stretch" gap={1}>
                        <TextInput
                          aria-label={`${t('settings.table.pattern', 'URL pattern')}: ${name}`}
                          size="S"
                          value={setting.pattern ?? DEFAULT_URL_PATTERN}
                          disabled={!setting.enabled}
                          placeholder={DEFAULT_URL_PATTERN}
                          onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                            updateLocal(ct, { pattern: e.target.value })
                          }
                          onBlur={() => save(settingFor(ct))}
                        />
                        <Typography variant="pi" textColor="neutral500">
                          {example}
                        </Typography>
                      </Flex>
                    </Td>
                  </Tr>
                );
              })}
            </Tbody>
          </Table>
        )}
        <Box paddingTop={4}>
          <Typography variant="pi" textColor="neutral600">
            {t(
              'settings.pattern.hint',
              "Use [field] for the field's value and [locale] for the entry's locale, e.g. /blog/[field]"
            )}
          </Typography>
        </Box>
      </Layouts.Content>
    </Page.Main>
  );
};

export { Settings };
