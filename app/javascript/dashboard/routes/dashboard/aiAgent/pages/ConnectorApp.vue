<script setup>
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { useAlert } from 'dashboard/composables';
import aiAgentAPI from 'dashboard/api/aiAgent';
import Button from 'dashboard/components-next/button/Button.vue';
import Dialog from 'dashboard/components-next/dialog/Dialog.vue';
import Input from 'dashboard/components-next/input/Input.vue';
import Switch from 'dashboard/components-next/switch/Switch.vue';
import { useAppConnections } from '../composables/useAppConnections';
import ActionMenu from '../components/ActionMenu.vue';
import AgentPageHeader from '../components/AgentPageHeader.vue';
import FieldLabel from '../components/FieldLabel.vue';
import ItemTable from '../components/ItemTable.vue';
import MenuSelect from '../components/MenuSelect.vue';
import RecordTable from '../components/RecordTable.vue';
import SectionTitle from '../components/SectionTitle.vue';

// One connected app: which records Magpie may read about a signed-in customer, and a try-out.
const props = defineProps({ provider: { type: String, required: true } });

const { t } = useI18n();
const router = useRouter();
const { apps, busy, load, disconnect } = useAppConnections();

const app = ref(null);
const lookups = ref([]);
const nameOf = key =>
  t(`AI_AGENT.CONNECTORS.LOOKUPS.${key.toUpperCase()}.NAME`);

const hintOf = key =>
  t(`AI_AGENT.CONNECTORS.LOOKUPS.${key.toUpperCase()}.HINT`);

const errorMessage = error =>
  error?.response?.data?.error || t('AI_AGENT_SETTINGS.APPS.ERROR');

const isSaving = ref(false);
const toggle = async (key, on) => {
  const enabled = lookups.value
    .filter(lookup => (lookup.key === key ? on : lookup.enabled))
    .map(lookup => lookup.key);
  isSaving.value = true;
  try {
    const { data } = await aiAgentAPI.setAppLookups(props.provider, enabled);
    lookups.value = lookups.value.map(lookup => ({
      ...lookup,
      enabled: data.enabled.includes(lookup.key),
    }));
  } catch (error) {
    useAlert(errorMessage(error));
  } finally {
    isSaving.value = false;
  }
};

const email = ref('');
const tested = ref('');
const options = computed(() =>
  lookups.value.map(({ key }) => ({ value: key, label: nameOf(key) }))
);
const isTesting = ref(false);
const testError = ref('');
// undefined until a test ran; null when the app has no contact with that email.
const record = ref(undefined);
const clearResult = () => {
  testError.value = '';
  record.value = undefined;
};
const test = async () => {
  if (!email.value.trim()) return;
  clearResult();
  isTesting.value = true;
  try {
    const { data } = await aiAgentAPI.testApp(props.provider, {
      lookup: tested.value,
      email: email.value.trim(),
    });
    record.value = data.record;
  } catch (error) {
    testError.value = errorMessage(error);
  } finally {
    isTesting.value = false;
  }
};

const lead = computed(() => [
  {
    key: 'lookup',
    label: t('AI_AGENT.CONNECTORS.COLUMNS.RECORD'),
    icon: 'i-lucide-database',
  },
]);
const trail = computed(() => [
  {
    key: 'on',
    label: t('AI_AGENT.CONNECTORS.COLUMNS.VISIBLE'),
    icon: 'i-lucide-eye',
    align: 'end',
    class: 'w-40',
  },
]);

const disconnectDialog = ref(null);
const menu = computed(() => [
  {
    label: t('AI_AGENT_SETTINGS.APPS.DISCONNECT'),
    action: 'delete',
    icon: 'i-lucide-unplug',
  },
]);
const backToList = () => router.replace({ name: 'ai_agent_connectors' });
const confirmDisconnect = async () => {
  const done = await disconnect(props.provider);
  disconnectDialog.value?.close();
  if (done) backToList();
};

onMounted(async () => {
  await load();
  app.value = apps.value.find(item => item.provider === props.provider);
  if (app.value?.status !== 'connected' || !app.value.lookups) {
    backToList();
    return;
  }
  lookups.value = app.value.lookups;
  tested.value = lookups.value[0]?.key ?? '';
});
</script>

<template>
  <div v-if="lookups.length" class="flex flex-col gap-8 max-w-3xl">
    <AgentPageHeader :title="app.name">
      <template #actions>
        <ActionMenu
          :items="menu"
          :aria-label="t('AI_AGENT.CONNECTORS.ACTIONS', { name: app.name })"
          @select="disconnectDialog?.open()"
        />
      </template>
    </AgentPageHeader>

    <section class="flex flex-col gap-3">
      <SectionTitle
        icon="i-lucide-search-check"
        :title="t('AI_AGENT.CONNECTORS.CUSTOMER_RECORDS')"
      />
      <ItemTable :lead="lead" :trail="trail">
        <tr
          v-for="lookup in lookups"
          :key="lookup.key"
          :data-test="`lookup-${lookup.key}`"
        >
          <td class="px-3 py-2.5">
            <span
              class="flex items-center gap-1.5 text-body-main font-medium text-n-slate-12"
            >
              {{ nameOf(lookup.key) }}
              <span
                v-tooltip.top="hintOf(lookup.key)"
                role="img"
                tabindex="0"
                :aria-label="hintOf(lookup.key)"
                class="i-lucide-info size-3.5 shrink-0 text-n-slate-9 cursor-help outline-none focus-visible:text-n-teal-10"
              />
            </span>
          </td>
          <td class="px-3 py-2.5">
            <div class="flex justify-end">
              <Switch
                :model-value="lookup.enabled"
                color="teal"
                :aria-label="nameOf(lookup.key)"
                :disabled="isSaving"
                @update:model-value="toggle(lookup.key, $event)"
              />
            </div>
          </td>
        </tr>
      </ItemTable>
    </section>

    <section class="flex flex-col gap-3">
      <SectionTitle
        icon="i-lucide-flask-conical"
        :title="t('AI_AGENT.CONNECTORS.TEST')"
      />
      <form
        class="flex flex-wrap items-end gap-3"
        data-test="test-lookup"
        @submit.prevent="test"
      >
        <div class="flex-1 min-w-56">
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
        <div class="w-44">
          <FieldLabel
            icon="i-lucide-database"
            :label="t('AI_AGENT.CONNECTORS.COLUMNS.RECORD')"
          />
          <MenuSelect
            v-model="tested"
            block
            tall
            :options="options"
            :aria-label="t('AI_AGENT.CONNECTORS.COLUMNS.RECORD')"
            @change="clearResult"
          />
        </div>
        <Button
          type="submit"
          :label="t('AI_AGENT.CONNECTORS.RUN')"
          icon="i-lucide-play"
          variant="faded"
          color="slate"
          :is-loading="isTesting"
          :disabled="!email.trim()"
        />
      </form>
      <p
        v-if="testError"
        role="alert"
        class="m-0 text-body-main text-n-ruby-11 text-pretty"
      >
        {{ testError }}
      </p>
      <p
        v-else-if="record === null"
        class="m-0 text-body-main text-n-slate-11 text-pretty"
      >
        {{ t('AI_AGENT.CONNECTORS.NO_CONTACT', { name: app.name }) }}
      </p>
      <RecordTable v-else-if="record" :record="record" />
    </section>

    <Dialog
      ref="disconnectDialog"
      type="alert"
      :title="t('AI_AGENT.CONNECTORS.DISCONNECT', { name: app.name })"
      :description="t('AI_AGENT.CONNECTORS.DISCONNECT_BODY')"
      :confirm-button-label="t('AI_AGENT_SETTINGS.APPS.DISCONNECT')"
      :is-loading="busy === provider"
      @confirm="confirmDisconnect"
    />
  </div>
</template>
