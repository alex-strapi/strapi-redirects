import React, { useEffect, useState } from 'react';
import { useIntl } from 'react-intl';
import { useFetchClient, useNotification } from '@strapi/strapi/admin';
import { Modal, Button, Grid, Field, Checkbox, Box } from '@strapi/design-system';
import { Check } from '@strapi/icons';

import { RedirectModalProps } from '../../../types/redirectPluginTypes';
import { getTranslation } from '../utils/getTranslation';
import { PLUGIN_ID } from '../pluginId';

type FormErrors = { source?: string; destination?: string };

const emptyForm = { source: '', destination: '', permanent: false };

const RedirectModal = ({
  visible,
  selectedRedirect = null,
  handleCloseRedirectModal,
  onRedirectSaved,
}: RedirectModalProps) => {
  const { formatMessage } = useIntl();
  const { toggleNotification } = useNotification();
  const { post, put } = useFetchClient();

  const [formData, setFormData] = useState(emptyForm);
  const [formErrors, setFormErrors] = useState<FormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Only an existing redirect (one with a documentId) is edited; a prefilled one is created.
  const isEditing = Boolean(selectedRedirect?.documentId);

  useEffect(() => {
    if (!visible) return;
    setFormErrors({});
    setFormData(
      selectedRedirect
        ? {
            source: selectedRedirect.source || '',
            destination: selectedRedirect.destination || '',
            permanent: Boolean(selectedRedirect.permanent),
          }
        : emptyForm
    );
  }, [selectedRedirect, visible]);

  const t = (id: string, defaultMessage: string, values?: Record<string, any>) =>
    formatMessage({ id: getTranslation(id), defaultMessage }, values);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setFormErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const validate = (): FormErrors => {
    const errors: FormErrors = {};
    const required = t('modal.redirect.error.required', 'This field is required');
    if (!formData.source.trim()) errors.source = required;
    if (!formData.destination.trim()) errors.destination = required;
    return errors;
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    e.stopPropagation();

    const errors = validate();
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    const payload = {
      source: formData.source.trim(),
      destination: formData.destination.trim(),
      permanent: formData.permanent,
    };

    setIsSubmitting(true);
    try {
      if (isEditing) {
        await put(`/${PLUGIN_ID}/${selectedRedirect!.documentId}`, payload);
      } else {
        await post(`/${PLUGIN_ID}`, payload);
      }

      toggleNotification({
        type: 'success',
        message: isEditing
          ? t('form.notification.updated', 'Redirect updated')
          : t('form.notification.created', 'Redirect created'),
      });

      onRedirectSaved();
      handleCloseRedirectModal();
    } catch (error: any) {
      const apiError = error?.response?.data?.error;
      const type = apiError?.details?.type;
      const message =
        apiError?.message || t('modal.redirect.error.generic', 'The redirect could not be saved.');

      if (type === 'LOOP') {
        setFormErrors({ source: message, destination: message });
      } else if (type === 'INVALID' && apiError?.details?.field === 'destination') {
        setFormErrors({ destination: message });
      } else {
        setFormErrors({ source: message });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal.Root
      open={visible}
      onOpenChange={(open: boolean) => !open && handleCloseRedirectModal()}
    >
      <Modal.Content>
        <Modal.Header>
          <Modal.Title>
            {isEditing
              ? t('modal.redirect.title.edit', 'Edit a Redirect')
              : t('modal.redirect.title.create', 'Add a Redirect')}
          </Modal.Title>
        </Modal.Header>
        <form onSubmit={handleSubmit} noValidate>
          <Modal.Body>
            <Grid.Root gap={5} gridCols={12}>
              <Grid.Item col={6} s={12} direction="column" alignItems="stretch">
                <Field.Root
                  name="source"
                  required
                  error={formErrors.source}
                  hint={t('modal.redirect.field.source.hint', 'The old path, e.g. /old-page')}
                >
                  <Field.Label>{t('modal.redirect.field.source', 'Source')}</Field.Label>
                  <Field.Input
                    type="text"
                    name="source"
                    value={formData.source}
                    onChange={handleChange}
                    placeholder="/old-page"
                    autoFocus
                  />
                  <Field.Hint />
                  <Field.Error />
                </Field.Root>
              </Grid.Item>
              <Grid.Item col={6} s={12} direction="column" alignItems="stretch">
                <Field.Root
                  name="destination"
                  required
                  error={formErrors.destination}
                  hint={t(
                    'modal.redirect.field.destination.hint',
                    'A path such as /new-page or a full URL'
                  )}
                >
                  <Field.Label>{t('modal.redirect.field.destination', 'Destination')}</Field.Label>
                  <Field.Input
                    type="text"
                    name="destination"
                    value={formData.destination}
                    onChange={handleChange}
                    placeholder="/new-page"
                  />
                  <Field.Hint />
                  <Field.Error />
                </Field.Root>
              </Grid.Item>
              <Grid.Item col={12} direction="column" alignItems="stretch">
                <Field.Root
                  name="permanent"
                  hint={t(
                    'modal.redirect.field.permanent.hint',
                    'Tells browsers and search engines the page has moved for good.'
                  )}
                >
                  <Checkbox
                    name="permanent"
                    checked={formData.permanent}
                    onCheckedChange={(checked: boolean | 'indeterminate') =>
                      setFormData((prev) => ({ ...prev, permanent: checked === true }))
                    }
                  >
                    {t('modal.redirect.field.permanent', 'Permanent redirect')}
                  </Checkbox>
                  <Box paddingTop={1}>
                    <Field.Hint />
                  </Box>
                </Field.Root>
              </Grid.Item>
            </Grid.Root>
          </Modal.Body>
          <Modal.Footer>
            <Button type="button" variant="tertiary" onClick={handleCloseRedirectModal}>
              {t('modal.cancel', 'Cancel')}
            </Button>
            <Button type="submit" startIcon={<Check />} loading={isSubmitting}>
              {t('modal.redirect.confirm', 'Save')}
            </Button>
          </Modal.Footer>
        </form>
      </Modal.Content>
    </Modal.Root>
  );
};

export { RedirectModal };
