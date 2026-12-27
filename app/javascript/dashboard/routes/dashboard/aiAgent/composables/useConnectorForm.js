import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import { inputNamesIn } from '../constants/connectorInputs';
import { EMAIL_PLACEHOLDER, READ_METHOD } from '../constants/connectors';

const EMPTY = {
  name: '',
  purpose: '',
  method: READ_METHOD,
  url: '',
  body: '',
  // What each {{placeholder}} asks the customer for, by its name.
  inputs: {},
  doneMessage: '',
  approverTeamId: '',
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
  method: connector.method,
  url: connector.url,
  body: connector.body ?? '',
  inputs: Object.fromEntries(
    connector.inputs.map(({ name, kind, ask }) => [name, { kind, ask }])
  ),
  doneMessage: connector.done_message ?? '',
  approverTeamId: connector.approver_team_id ?? '',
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

  const isRead = computed(() => form.value.method === READ_METHOD);
  const inputs = computed(() =>
    inputNamesIn(
      isRead.value ? form.value.url : `${form.value.url} ${form.value.body}`
    ).map(name => ({ name, kind: 'text', ask: '', ...form.value.inputs[name] }))
  );
  const changeInput = (name, change) => {
    const { kind, ask } = inputs.value.find(input => input.name === name);
    form.value.inputs = {
      ...form.value.inputs,
      [name]: { kind, ask, ...change },
    };
  };
  const inputsBody = computed(() =>
    inputs.value.map(input => ({ ...input, ask: input.ask.trim() }))
  );
  // Anyone can guess a number, so then the answer has to carry the customer's email.
  const needsEmailField = computed(
    () => isRead.value && inputs.value.some(({ kind }) => kind !== 'date')
  );
  const hasAddress = computed(() => {
    const { url } = form.value;
    if (!isRead.value || needsEmailField.value) return Boolean(url.trim());
    return url.includes(EMAIL_PLACEHOLDER);
  });
  const isDescribed = computed(() =>
    inputs.value.every(({ ask }) => ask.trim())
  );
  const hasRequest = computed(
    () => hasAddress.value && isDescribed.value && hasKey.value
  );

  // What the API answered for the test email: { path, sample, sensitive, matches_email }.
  const tested = ref([]);
  const isTesting = ref(false);
  const testError = ref('');
  const test = async (email, values = {}) => {
    isTesting.value = true;
    testError.value = '';
    try {
      const { data } = await aiAgentAPI.testConnector({
        ...(saved.value ? { id: saved.value.id } : {}),
        url: form.value.url.trim(),
        auth: auth.value,
        inputs: inputsBody.value,
        values,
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
    if (!hasAddress.value) {
      return isRead.value ? 'ADDRESS' : 'CHANGE_ADDRESS';
    }
    if (!isDescribed.value) return 'INPUTS';
    if (!hasKey.value) return 'KEY';
    if (!isRead.value) return form.value.doneMessage.trim() ? '' : 'DONE';
    if (!form.value.fields.length) return 'FIELDS';
    if (needsEmailField.value && !form.value.emailField) return 'EMAIL_FIELD';
    return '';
  });

  const isSaving = ref(false);
  const save = async () => {
    const { name, purpose, method, url, enabled } = form.value;
    const request = {
      name: name.trim(),
      purpose: purpose.trim(),
      method,
      url: url.trim(),
      auth: auth.value,
      inputs: inputsBody.value,
      enabled,
      ...(isRead.value
        ? {
            fields: form.value.fields,
            email_field: form.value.emailField || null,
          }
        : {
            body: form.value.body.trim() || null,
            done_message: form.value.doneMessage.trim(),
            approver_team_id: form.value.approverTeamId || null,
          }),
    };
    isSaving.value = true;
    error.value = '';
    try {
      const { data } = saved.value
        ? await aiAgentAPI.updateConnector(saved.value.id, request)
        : await aiAgentAPI.createConnector(request);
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
    isRead,
    inputs,
    changeInput,
    needsEmailField,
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
