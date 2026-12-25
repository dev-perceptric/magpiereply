import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import { EMAIL_PLACEHOLDER } from '../constants/connectors';

const EMPTY = {
  name: '',
  purpose: '',
  url: '',
  kind: 'none',
  header: '',
  key: '',
  fields: [],
  emailField: '',
  enabled: true,
};

const formFrom = connector => ({
  name: connector.name,
  purpose: connector.purpose,
  url: connector.url,
  kind: connector.auth.kind,
  header: connector.auth.header ?? '',
  // The saved key never comes back; empty keeps it.
  key: '',
  fields: [...connector.fields],
  emailField: connector.email_field ?? '',
  enabled: connector.enabled,
});

// One custom connector while it is edited: the form, its test request and saving.
export const useConnectorForm = () => {
  const { t } = useI18n();

  const form = ref({ ...EMPTY });
  const saved = ref(null);
  const original = ref(JSON.stringify(EMPTY));
  const start = connector => {
    saved.value = connector;
    form.value = connector ? formFrom(connector) : { ...EMPTY };
    original.value = JSON.stringify(form.value);
  };
  const isDirty = computed(() => JSON.stringify(form.value) !== original.value);

  const error = ref('');
  const errorMessage = caught =>
    caught?.response?.data?.error || t('AI_AGENT_SETTINGS.APPS.ERROR');

  const auth = computed(() => {
    const { kind, header, key } = form.value;
    if (kind === 'none') return { kind };
    return {
      kind,
      ...(kind === 'header' ? { header: header.trim() } : {}),
      ...(key.trim() ? { value: key.trim() } : {}),
    };
  });
  const hasKey = computed(() => {
    const { kind, header, key } = form.value;
    if (kind === 'none') return true;
    if (kind === 'header' && !header.trim()) return false;
    return Boolean(key.trim()) || Boolean(saved.value?.auth.saved);
  });
  const hasRequest = computed(
    () => form.value.url.includes(EMAIL_PLACEHOLDER) && hasKey.value
  );

  // What the API answered for the test email: { path, sample, sensitive, matches_email }.
  const tested = ref([]);
  const isTesting = ref(false);
  const testError = ref('');
  const test = async email => {
    isTesting.value = true;
    testError.value = '';
    try {
      const { data } = await aiAgentAPI.testConnector({
        ...(saved.value ? { id: saved.value.id } : {}),
        url: form.value.url.trim(),
        auth: auth.value,
        email: email.trim(),
      });
      const isFirst = !form.value.fields.length;
      tested.value = data.fields;
      // The first test starts with everything a customer may hear about; later ones keep the team's picks.
      if (isFirst) {
        form.value.fields = data.fields
          .filter(field => !field.sensitive)
          .map(field => field.path);
      }
      if (!form.value.emailField) {
        form.value.emailField =
          data.fields.find(field => field.matches_email)?.path ?? '';
      }
    } catch (caught) {
      testError.value = errorMessage(caught);
    } finally {
      isTesting.value = false;
    }
  };

  // Fields picked before stay listed, even if this customer's answer didn't have them.
  const fields = computed(() => {
    const seen = new Set(tested.value.map(field => field.path));
    const rest = (saved.value?.fields ?? []).filter(path => !seen.has(path));
    return [
      ...tested.value,
      ...rest.map(path => ({ path, sample: '', sensitive: false })),
    ];
  });
  const toggleField = (path, on) => {
    const rest = form.value.fields.filter(item => item !== path);
    form.value.fields = on ? [...rest, path] : rest;
  };

  // The first thing still missing, as a key for the text beside Save.
  const missing = computed(() => {
    if (!form.value.name.trim()) return 'NAME';
    if (!form.value.purpose.trim()) return 'PURPOSE';
    if (!form.value.url.includes(EMAIL_PLACEHOLDER)) return 'ADDRESS';
    if (!hasKey.value) return 'KEY';
    if (!form.value.fields.length) return 'FIELDS';
    return '';
  });

  const isSaving = ref(false);
  const save = async () => {
    const { name, purpose, url, fields: picked, enabled } = form.value;
    const body = {
      name: name.trim(),
      purpose: purpose.trim(),
      url: url.trim(),
      auth: auth.value,
      fields: picked,
      email_field: form.value.emailField || null,
      enabled,
    };
    isSaving.value = true;
    error.value = '';
    try {
      const { data } = saved.value
        ? await aiAgentAPI.updateConnector(saved.value.id, body)
        : await aiAgentAPI.createConnector(body);
      start(data.connector);
      return true;
    } catch (caught) {
      error.value = errorMessage(caught);
      return false;
    } finally {
      isSaving.value = false;
    }
  };

  return {
    form,
    saved,
    start,
    isDirty,
    error,
    errorMessage,
    hasRequest,
    test,
    isTesting,
    testError,
    fields,
    toggleField,
    missing,
    save,
    isSaving,
  };
};
