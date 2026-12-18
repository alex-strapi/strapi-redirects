import React, { useEffect, useMemo, useState } from 'react';
import { useIntl } from 'react-intl';
import { useLocation } from 'react-router-dom';
import {
  useFetchClient,
  unstable_useContentManagerContext as useContentManagerContext,
} from '@strapi/strapi/admin';
import { Box, Button, Typography, Flex } from '@strapi/design-system';
import { ArrowRight } from '@strapi/icons';

import { LifecycleSetting, RedirectType } from '../../../types/redirectPluginTypes';
import { RedirectModal } from './RedirectModal';
import { PLUGIN_ID } from '../pluginId';
import { getTranslation } from '../utils/getTranslation';
import { formatUrlPattern, getLocaleFromSearch } from '../utils/urlPattern';

/**
 * Shown in the Content Manager's edit view. When the configured URL field of an existing entry
 * changes, offer to create a redirect from the old URL to the new one.
 */
const RedirectAlert: React.FC = () => {
  const { formatMessage } = useIntl();
  const { search } = useLocation();
  const { form, model } = useContentManagerContext();
  const { initialValues, values } = form as {
    initialValues: Record<string, any>;
    values: Record<string, any>;
  };

  const { get } = useFetchClient();

  const [setting, setSetting] = useState<LifecycleSetting | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [dismissedFor, setDismissedFor] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    get<LifecycleSetting[]>(`/${PLUGIN_ID}/settings`)
      .then((res) => {
        if (cancelled) return;
        const list = Array.isArray(res.data) ? res.data : [];
        setSetting(list.find((s) => s.uid === model) ?? null);
      })
      .catch(() => {
        // Settings are optional; without them the prompt just stays hidden.
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model]);

  const redirectData = useMemo<RedirectType | null>(() => {
    if (!setting?.enabled || !setting.field) return null;

    const before = initialValues?.[setting.field];
    const after = values?.[setting.field];

    // New entries have no old URL to redirect from.
    if (typeof before !== 'string' || before.trim() === '') return null;
    if (typeof after !== 'string' || after.trim() === '' || before === after) return null;

    const locale = getLocaleFromSearch(search);
    return {
      source: formatUrlPattern(setting.pattern, before, locale),
      destination: formatUrlPattern(setting.pattern, after, locale),
      permanent: true,
    };
  }, [setting, initialValues, values, search]);

  const key = redirectData ? `${redirectData.source}->${redirectData.destination}` : null;
  if (!redirectData || key === dismissedFor) return null;

  return (
    <Box padding={4} background="primary100" borderColor="primary200" hasRadius width="100%">
      <Flex direction="column" alignItems="stretch" gap={3}>
        <Typography variant="omega">
          {formatMessage(
            {
              id: getTranslation('prompt.message'),
              defaultMessage:
                'The {field} field has changed. Create a redirect from the old URL to the new one?',
            },
            { field: <strong key="field">{setting?.field}</strong> }
          )}
        </Typography>
        <Flex gap={2} alignItems="center" wrap="wrap">
          <Typography variant="pi" textColor="neutral700" ellipsis title={redirectData.source}>
            {redirectData.source}
          </Typography>
          <ArrowRight width="12px" height="12px" aria-hidden />
          <Typography variant="pi" textColor="neutral700" ellipsis title={redirectData.destination}>
            {redirectData.destination}
          </Typography>
        </Flex>
        <Button onClick={() => setModalVisible(true)} variant="secondary" size="S" fullWidth>
          {formatMessage({
            id: getTranslation('prompt.button'),
            defaultMessage: 'Create redirect',
          })}
        </Button>
      </Flex>

      <RedirectModal
        visible={modalVisible}
        selectedRedirect={redirectData}
        handleCloseRedirectModal={() => setModalVisible(false)}
        onRedirectSaved={() => setDismissedFor(key)}
      />
    </Box>
  );
};

export default RedirectAlert;
