<script setup>
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { onBeforeRouteLeave, useRouter } from 'vue-router';
import { useAlert } from 'dashboard/composables';
import aiAgentAPI from 'dashboard/api/aiAgent';
import Button from 'dashboard/components-next/button/Button.vue';
import Dialog from 'dashboard/components-next/dialog/Dialog.vue';
import Input from 'dashboard/components-next/input/Input.vue';
import Switch from 'dashboard/components-next/switch/Switch.vue';
import TextArea from 'dashboard/components-next/textarea/TextArea.vue';
import { useConnectorForm } from '../composables/useConnectorForm';
import {
  EMAIL_PLACEHOLDER,
  MAX_CONNECTOR_NAME,
  MAX_CONNECTOR_PURPOSE,
  MAX_DONE_MESSAGE,
  METHODS,
  SIGN_INS,
} from '../constants/connectors';
import { inputLabel } from '../constants/connectorInputs';
import AgentPageHeader from '../components/AgentPageHeader.vue';
import ConnectorFields from '../components/ConnectorFields.vue';
import ConnectorInputs from '../components/ConnectorInputs.vue';
import FieldLabel from '../components/FieldLabel.vue';
import MenuSelect from '../components/MenuSelect.vue';
import SectionTitle from '../components/SectionTitle.vue';

// One custom connector: an address on the team's own system, tested before it's saved.
// Without an id this is a new one.
const props = defineProps({ connectorId: { type: String, default: '' } });

const { t } = useI18n();
const router = useRouter();
const {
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
} = useConnectorForm();

const ORDER_PLACEHOLDER = '{{order_number}}';
const BODY_EXAMPLE = `{ "order": "${ORDER_PLACEHOLDER}", "email": "${EMAIL_PLACEHOLDER}" }`;

const isReady = ref(!props.connectorId);
const email = ref('');
// An example of each detail, for the test.
const examples = ref({});
const teams = ref([]);

const methods = computed(() =>
  METHODS.map(method => ({
    value: method,
    label: t(`AI_AGENT.CONNECTORS.METHODS.${method}`),
  }))
);
const approvers = computed(() => [
  { value: '', label: t('AI_AGENT.CONNECTORS.ONLY_ADMINS') },
  ...teams.value.map(({ id, name }) => ({ value: id, label: name })),
]);
const canTest = computed(
  () =>
    hasRequest.value &&
    email.value.trim() &&
    inputs.value.every(({ name }) => examples.value[name]?.trim())
);
const runTest = () =>
  test(
    email.value,
    Object.fromEntries(
      inputs.value.map(({ name }) => [name, examples.value[name].trim()])
    )
  );

const signIns = computed(() =>
  SIGN_INS.map(kind => ({
    value: kind,
    label: t(`AI_AGENT.CONNECTORS.SIGN_INS.${kind.toUpperCase()}`),
  }))
);
const emailFields = computed(() => [
  ...(needsEmailField.value
    ? []
    : [{ value: '', label: t('AI_AGENT.CONNECTORS.NO_EMAIL_FIELD') }]),
  ...fields.value.map(({ path }) => ({ value: path, label: path })),
  // A field picked earlier stays shown before the next test.
  ...(form.value.emailField &&
  !fields.value.some(({ path }) => path === form.value.emailField)
    ? [{ value: form.value.emailField, label: form.value.emailField }]
    : []),
]);

const goToList = () => router.push({ name: 'ai_agent_connectors' });
const submit = async () => {
  if (missing.value || isSaving.value) return;
  if (!(await save())) return;
  useAlert(t('AI_AGENT.CONNECTORS.SAVED'));
  goToList();
};

const deleteDialog = ref(null);
const isDeleting = ref(false);
const confirmDelete = async () => {
  isDeleting.value = true;
  try {
    await aiAgentAPI.removeConnector(saved.value.id);
    // Nothing left to lose, so leaving doesn't ask.
    start(null);
    goToList();
  } catch (caught) {
    error.value = errorMessage(caught);
  } finally {
    isDeleting.value = false;
    deleteDialog.value?.close();
  }
};

// Leaving with unsaved changes asks first.
const leaveDialog = ref(null);
let answerLeave = null;
const settle = answer => {
  answerLeave?.(answer);
  answerLeave = null;
};
onBeforeRouteLeave(() => {
  if (!isDirty.value) return true;
  return new Promise(resolve => {
    answerLeave = resolve;
    leaveDialog.value?.open();
  });
});
const confirmLeave = () => {
  settle(true);
  leaveDialog.value?.close();
};

onMounted(async () => {
  try {
    const { data } = await aiAgentAPI.connectors();
    teams.value = data.teams;
    if (!props.connectorId) return;
    const connector = data.connectors.find(
      ({ id }) => String(id) === props.connectorId
    );
    if (!connector) {
      goToList();
      return;
    }
    start(connector);
    isReady.value = true;
  } catch (caught) {
    useAlert(errorMessage(caught));
  }
});
</script>

<template>
  <div v-if="isReady" class="flex flex-col gap-8 max-w-3xl">
    <AgentPageHeader
      icon="i-lucide-code"
      :title="saved?.name || t('AI_AGENT.CONNECTORS.NEW')"
    />

    <p
      v-if="saved?.last_error"
      class="flex items-start gap-2 m-0 text-body-main text-n-ruby-11 text-pretty"
    >
      <span
        class="i-lucide-triangle-alert size-4 mt-0.5 shrink-0"
        aria-hidden="true"
      />
      {{ saved.last_error }}
    </p>

    <section class="flex flex-col gap-4">
      <SectionTitle
        icon="i-lucide-link"
        :title="t('AI_AGENT.CONNECTORS.CONNECTION')"
      />
      <div>
        <FieldLabel
          for="connector-name"
          icon="i-lucide-type"
          :label="t('AI_AGENT.CONNECTORS.FIELDS.NAME')"
        />
        <Input
          id="connector-name"
          v-model="form.name"
          :maxlength="MAX_CONNECTOR_NAME"
          :placeholder="t('AI_AGENT.CONNECTORS.PLACEHOLDERS.NAME')"
        />
      </div>
      <div>
        <FieldLabel
          for="connector-purpose"
          icon="i-lucide-message-square-text"
          :label="t('AI_AGENT.CONNECTORS.FIELDS.PURPOSE')"
          :hint="t('AI_AGENT.CONNECTORS.HINTS.PURPOSE')"
        />
        <TextArea
          id="connector-purpose"
          v-model="form.purpose"
          auto-height
          min-height="2.5rem"
          :max-length="MAX_CONNECTOR_PURPOSE"
          :placeholder="t('AI_AGENT.CONNECTORS.PLACEHOLDERS.PURPOSE')"
        />
      </div>
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-[11rem_1fr]">
        <div>
          <FieldLabel
            icon="i-lucide-arrow-left-right"
            :label="t('AI_AGENT.CONNECTORS.FIELDS.METHOD')"
            :hint="t('AI_AGENT.CONNECTORS.HINTS.METHOD')"
          />
          <MenuSelect
            v-model="form.method"
            block
            tall
            name="method"
            :options="methods"
            :aria-label="t('AI_AGENT.CONNECTORS.FIELDS.METHOD')"
          />
        </div>
        <div>
          <FieldLabel
            for="connector-address"
            icon="i-lucide-globe"
            :label="t('AI_AGENT.CONNECTORS.FIELDS.ADDRESS')"
            :hint="
              t('AI_AGENT.CONNECTORS.HINTS.ADDRESS', {
                placeholder: EMAIL_PLACEHOLDER,
                example: ORDER_PLACEHOLDER,
              })
            "
          />
          <Input
            id="connector-address"
            v-model="form.url"
            :placeholder="`https://api.example.com/customers?email=${EMAIL_PLACEHOLDER}`"
          />
        </div>
      </div>
      <div v-if="!isRead">
        <FieldLabel
          for="connector-body"
          icon="i-lucide-braces"
          :label="t('AI_AGENT.CONNECTORS.FIELDS.BODY')"
          :hint="t('AI_AGENT.CONNECTORS.HINTS.BODY')"
        />
        <TextArea
          id="connector-body"
          v-model="form.body"
          auto-height
          min-height="4rem"
          :placeholder="BODY_EXAMPLE"
        />
      </div>
      <ConnectorInputs
        v-if="inputs.length"
        :inputs="inputs"
        @change="changeInput"
      />
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <FieldLabel
            icon="i-lucide-key-round"
            :label="t('AI_AGENT.CONNECTORS.FIELDS.SIGN_IN')"
          />
          <MenuSelect
            v-model="form.kind"
            block
            tall
            :options="signIns"
            :aria-label="t('AI_AGENT.CONNECTORS.FIELDS.SIGN_IN')"
          />
        </div>
        <div v-if="form.kind === 'header'">
          <FieldLabel
            for="connector-header"
            icon="i-lucide-tag"
            :label="t('AI_AGENT.CONNECTORS.FIELDS.HEADER')"
          />
          <Input
            id="connector-header"
            v-model="form.header"
            :placeholder="t('AI_AGENT.CONNECTORS.PLACEHOLDERS.HEADER')"
          />
        </div>
        <div v-if="form.kind !== 'none'">
          <FieldLabel
            for="connector-key"
            icon="i-lucide-lock"
            :label="t('AI_AGENT.CONNECTORS.FIELDS.KEY')"
            :hint="t('AI_AGENT.CONNECTORS.HINTS.KEY')"
          />
          <Input
            id="connector-key"
            v-model="form.key"
            type="password"
            autocomplete="new-password"
            :placeholder="
              saved?.auth.saved
                ? t('AI_AGENT.CONNECTORS.PLACEHOLDERS.SAVED_KEY')
                : ''
            "
          />
        </div>
      </div>
    </section>

    <section v-if="!isRead" class="flex flex-col gap-4">
      <SectionTitle
        icon="i-lucide-circle-check"
        :title="t('AI_AGENT.CONNECTORS.APPROVAL')"
      />
      <div class="sm:w-1/2">
        <FieldLabel
          icon="i-lucide-users"
          :label="t('AI_AGENT.CONNECTORS.FIELDS.APPROVER')"
          :hint="t('AI_AGENT.CONNECTORS.HINTS.APPROVER')"
        />
        <MenuSelect
          v-model="form.approverTeamId"
          block
          tall
          name="approver"
          :options="approvers"
          :aria-label="t('AI_AGENT.CONNECTORS.FIELDS.APPROVER')"
        />
      </div>
      <div>
        <FieldLabel
          for="connector-done"
          icon="i-lucide-send"
          :label="t('AI_AGENT.CONNECTORS.FIELDS.DONE')"
          :hint="t('AI_AGENT.CONNECTORS.HINTS.DONE')"
        />
        <TextArea
          id="connector-done"
          v-model="form.doneMessage"
          auto-height
          min-height="2.5rem"
          :max-length="MAX_DONE_MESSAGE"
          :placeholder="t('AI_AGENT.CONNECTORS.PLACEHOLDERS.DONE')"
        />
      </div>
    </section>

    <section v-else class="flex flex-col gap-4">
      <SectionTitle
        icon="i-lucide-flask-conical"
        :title="t('AI_AGENT.CONNECTORS.TEST')"
      />
      <form
        class="flex flex-wrap items-end gap-3"
        data-test="test-connector"
        @submit.prevent="runTest"
      >
        <div v-for="input in inputs" :key="input.name" class="w-40">
          <FieldLabel
            :for="`example-${input.name}`"
            icon="i-lucide-text-cursor-input"
            :label="inputLabel(input.name)"
          />
          <Input
            :id="`example-${input.name}`"
            v-model="examples[input.name]"
            :type="input.kind === 'date' ? 'date' : 'text'"
          />
        </div>
        <div class="flex-1 min-w-48">
          <FieldLabel
            for="test-email"
            icon="i-lucide-mail"
            :label="t('AI_AGENT.CONNECTORS.TEST_EMAIL')"
            :hint="t('AI_AGENT.CONNECTORS.TEST_EMAIL_HINT')"
          />
          <Input
            id="test-email"
            v-model="email"
            type="email"
            :placeholder="t('AI_AGENT.CONNECTORS.TEST_EMAIL_PLACEHOLDER')"
          />
        </div>
        <Button
          type="submit"
          :label="t('AI_AGENT.CONNECTORS.RUN')"
          icon="i-lucide-play"
          variant="faded"
          color="slate"
          :is-loading="isTesting"
          :disabled="!canTest"
        />
      </form>
      <p
        v-if="testError"
        role="alert"
        class="m-0 text-body-main text-n-ruby-11 text-pretty"
      >
        {{ testError }}
      </p>
      <template v-if="fields.length">
        <ConnectorFields
          :fields="fields"
          :picked="form.fields"
          @toggle="toggleField"
        />
        <div class="sm:w-1/2">
          <FieldLabel
            icon="i-lucide-shield-check"
            :label="t('AI_AGENT.CONNECTORS.FIELDS.EMAIL_FIELD')"
            :hint="t('AI_AGENT.CONNECTORS.HINTS.EMAIL_FIELD')"
          />
          <MenuSelect
            v-model="form.emailField"
            block
            tall
            :options="emailFields"
            :aria-label="t('AI_AGENT.CONNECTORS.FIELDS.EMAIL_FIELD')"
          />
        </div>
      </template>
    </section>

    <div class="flex flex-col gap-4 pt-4 border-t border-n-weak">
      <div class="flex items-center gap-2">
        <Switch
          v-model="form.enabled"
          color="teal"
          :aria-label="t('AI_AGENT.CONNECTORS.FIELDS.ENABLED')"
        />
        <span class="text-body-main text-n-slate-12">
          {{ t('AI_AGENT.CONNECTORS.FIELDS.ENABLED') }}
        </span>
      </div>
      <p
        v-if="error"
        role="alert"
        class="m-0 text-body-main text-n-ruby-11 text-pretty"
      >
        {{ error }}
      </p>
      <div class="flex flex-wrap items-center gap-2">
        <Button
          color="teal"
          :label="t('AI_AGENT.CONNECTORS.SAVE')"
          :disabled="!isDirty || Boolean(missing)"
          :is-loading="isSaving"
          @click="submit"
        />
        <Button
          variant="ghost"
          color="slate"
          :label="t('AI_AGENT.CONNECTORS.CANCEL')"
          @click="goToList"
        />
        <span
          v-if="isDirty && missing"
          data-test="missing"
          class="text-label-small text-n-slate-11 text-pretty"
        >
          {{ t(`AI_AGENT.CONNECTORS.MISSING.${missing}`) }}
        </span>
        <Button
          v-if="saved"
          class="ms-auto"
          variant="ghost"
          color="ruby"
          :label="t('AI_AGENT.CONNECTORS.DELETE')"
          @click="deleteDialog?.open()"
        />
      </div>
    </div>

    <Dialog
      ref="deleteDialog"
      type="alert"
      :title="t('AI_AGENT.CONNECTORS.DELETE_TITLE')"
      :description="t('AI_AGENT.CONNECTORS.DELETE_BODY')"
      :confirm-button-label="t('AI_AGENT.CONNECTORS.DELETE')"
      :is-loading="isDeleting"
      @confirm="confirmDelete"
    />
    <Dialog
      ref="leaveDialog"
      type="alert"
      :title="t('AI_AGENT.CONNECTORS.LEAVE_TITLE')"
      :description="t('AI_AGENT.CONNECTORS.LEAVE_BODY')"
      :confirm-button-label="t('AI_AGENT.CONNECTORS.LEAVE')"
      :cancel-button-label="t('AI_AGENT.CONNECTORS.STAY')"
      @confirm="confirmLeave"
      @close="settle(false)"
    />
  </div>
</template>
