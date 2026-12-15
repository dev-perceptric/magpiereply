<script setup>
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import aiAgentAPI from 'dashboard/api/aiAgent';
import TabBar from 'dashboard/components-next/tabbar/TabBar.vue';
import { useTrainSection } from '../composables/useTrainSection';
import { MAX_CUSTOMER_FIELDS } from '../constants/limits';
import { BROWSER_FIELD_KEYS } from '../constants/customerData';
import AppConnections from '../components/AppConnections.vue';
import CustomerFields from '../components/CustomerFields.vue';
import CustomerPreview from '../components/CustomerPreview.vue';

const TABS = ['customer', 'connectors'];

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const section = useTrainSection('customer_data');

const tabs = computed(() =>
  TABS.map(tab => ({
    key: tab,
    label: t(`AI_AGENT.DATA.TABS.${tab.toUpperCase()}`),
  }))
);
const activeTab = computed(() =>
  route.query.tab === 'connectors' ? 'connectors' : 'customer'
);
const changeTab = ({ key }) => {
  const { tab, ...rest } = route.query;
  router.replace({ query: key === 'customer' ? rest : { ...rest, tab: key } });
};

const rows = computed(() => [
  ...section.fields.value.map(field => ({ ...field, custom: false })),
  ...section.customFields.value.map(field => ({ ...field, custom: true })),
]);
// Keys that match no row (a deleted custom attribute) are not counted and are dropped on the next save.
const enabled = computed(() => {
  const known = new Set(rows.value.map(row => row.key));
  return (section.draft.value?.enabled ?? []).filter(key => known.has(key));
});
const atLimit = computed(() => enabled.value.length >= MAX_CUSTOMER_FIELDS);
const browserFields = computed(() =>
  rows.value
    .filter(
      row =>
        BROWSER_FIELD_KEYS.includes(row.key) && enabled.value.includes(row.key)
    )
    .map(row => row.label)
);

// What Magpie sees: the facts for one contact, read with the draft settings.
const contact = ref(null);
const facts = ref([]);
const previewing = ref(false);
const previewError = ref('');
let previewRun = 0;

const loadPreview = async () => {
  previewRun += 1;
  const mine = previewRun;
  previewError.value = '';
  if (!contact.value) {
    facts.value = [];
    previewing.value = false;
    return;
  }
  previewing.value = true;
  try {
    const { data } = await aiAgentAPI.previewCustomer(contact.value.id, true);
    if (mine === previewRun) facts.value = data.facts;
  } catch (caught) {
    if (mine !== previewRun) return;
    facts.value = [];
    previewError.value =
      caught?.response?.data?.error || t('AI_AGENT.TRAIN.ERROR');
  } finally {
    if (mine === previewRun) previewing.value = false;
  }
};

watch(contact, loadPreview);

const toggle = async (key, on) => {
  const next = on
    ? [...enabled.value, key]
    : enabled.value.filter(k => k !== key);
  // The preview reads the saved draft, so it reloads once the save is accepted.
  if ((await section.save({ enabled: next })) && contact.value) loadPreview();
};
</script>

<template>
  <div class="flex flex-col gap-6 max-w-6xl">
    <header class="flex flex-col gap-3">
      <h1 class="text-heading-1 text-n-slate-12">
        {{ t('AI_AGENT.DATA.TITLE') }}
      </h1>
      <TabBar
        :tabs="tabs"
        :initial-active-tab="TABS.indexOf(activeTab)"
        @tab-changed="changeTab"
      />
    </header>

    <div v-if="activeTab === 'customer'" class="flex flex-col gap-3">
      <div class="flex flex-col gap-1">
        <h2 class="text-heading-2 text-n-slate-12">
          {{ t('AI_AGENT.DATA.CUSTOMER_TITLE') }}
        </h2>
        <p class="mb-0 text-body-para text-n-slate-11">
          {{ t('AI_AGENT.DATA.CUSTOMER_DESCRIPTION') }}
        </p>
      </div>
      <div class="flex flex-wrap items-start gap-6">
        <div class="flex flex-col grow-[3] basis-[36rem] min-w-0 gap-2">
          <template v-if="section.draft.value">
            <CustomerFields
              :rows="rows"
              :enabled="enabled"
              :at-limit="atLimit"
              :is-saving="section.saving.value"
              @toggle="toggle"
            />
            <p
              class="mb-0 text-body-main"
              :class="atLimit ? 'text-n-ruby-11' : 'text-n-slate-11'"
            >
              {{
                t('AI_AGENT.DATA.COUNT', {
                  n: enabled.length,
                  max: MAX_CUSTOMER_FIELDS,
                })
              }}
            </p>
          </template>
          <p
            v-if="section.error.value"
            role="alert"
            class="mb-0 text-body-main text-n-ruby-11"
          >
            {{ section.error.value }}
          </p>
        </div>
        <div class="grow basis-[20rem] min-w-0">
          <CustomerPreview
            v-model:contact="contact"
            :facts="facts"
            :browser-fields="browserFields"
            :is-loading="previewing"
            :error="previewError"
          />
        </div>
      </div>
    </div>

    <section v-else class="flex flex-col gap-3 max-w-3xl">
      <div class="flex flex-col gap-1">
        <h2 class="text-heading-2 text-n-slate-12">
          {{ t('AI_AGENT.DATA.CONNECTORS_TITLE') }}
        </h2>
        <p class="mb-0 text-body-para text-n-slate-11">
          {{ t('AI_AGENT.DATA.CONNECTORS_DESCRIPTION') }}
        </p>
      </div>
      <AppConnections />
    </section>
  </div>
</template>
