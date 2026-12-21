<script setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import AttributeAPI from 'dashboard/api/attributes';
import TabBar from 'dashboard/components-next/tabbar/TabBar.vue';
import { useTrainSection } from '../composables/useTrainSection';
import { MAX_CUSTOMER_FIELDS } from '../constants/limits';
import { GROUP_OF_SOURCE, SYSTEM_FIELD_KEYS } from '../constants/customerData';
import AppConnections from '../components/AppConnections.vue';
import CustomerFields from '../components/CustomerFields.vue';
import CustomerTests from '../components/CustomerTests.vue';
import AgentPageHeader from '../components/AgentPageHeader.vue';

const TABS = ['customer', 'connectors', 'tests'];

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
  TABS.includes(route.query.tab) ? route.query.tab : 'customer'
);
const changeTab = ({ key }) => {
  const { tab, ...rest } = route.query;
  router.replace({ query: key === 'customer' ? rest : { ...rest, tab: key } });
};

// Who can set a built-in field, by where its value comes from.
const builtInSetter = field => {
  if (field.from === 'conversation') return 'browser';
  if (field.from === 'company') return 'team';
  return SYSTEM_FIELD_KEYS.includes(field.key) ? 'system' : 'customer';
};

// A lock saved here shows at once, before the section is fetched again.
const locks = ref({});

const rows = computed(() => {
  const companies = section.companiesEnabled.value;
  const builtIn = section.fields.value
    .filter(field => companies || field.from !== 'company')
    .map(field => ({
      ...field,
      custom: false,
      group: GROUP_OF_SOURCE[field.from] ?? 'people',
      type: field.type ?? 'text',
      setter: builtInSetter(field),
    }));
  const custom = section.customFields.value.map(field => {
    const people = field.object !== 'company';
    let setter = 'team';
    if (people) {
      setter = (locks.value[field.key] ?? field.locked) ? 'locked' : 'anyone';
    }
    return {
      ...field,
      custom: true,
      description: field.description ?? '',
      group: people ? 'people' : 'company',
      setter,
    };
  });
  return [...builtIn, ...custom];
});
// Keys that match no row (a deleted custom attribute) are not counted and are dropped on the next save.
const enabled = computed(() => {
  const known = new Set(rows.value.map(row => row.key));
  return (section.draft.value?.enabled ?? []).filter(key => known.has(key));
});
const atLimit = computed(() => enabled.value.length >= MAX_CUSTOMER_FIELDS);

// The Tests tab's contact stays picked while you switch tabs.
const contact = ref(null);

const toggle = (key, on) => {
  const next = on
    ? [...enabled.value, key]
    : enabled.value.filter(k => k !== key);
  section.save({ enabled: next });
};

const locking = ref('');
const lockError = ref('');
const lock = async (row, locked) => {
  locking.value = row.key;
  lockError.value = '';
  try {
    await AttributeAPI.update(row.id, {
      custom_attribute_definition: { widget_locked: locked },
    });
    locks.value = { ...locks.value, [row.key]: locked };
  } catch (caught) {
    lockError.value =
      caught?.response?.data?.message || t('AI_AGENT.TRAIN.ERROR');
  } finally {
    locking.value = '';
  }
};
</script>

<template>
  <div class="flex flex-col gap-6">
    <AgentPageHeader :title="t('AI_AGENT.DATA.TITLE')" />
    <header class="flex flex-col gap-3">
      <TabBar
        color="teal"
        :tabs="tabs"
        :initial-active-tab="TABS.indexOf(activeTab)"
        @tab-changed="changeTab"
      />
    </header>

    <p
      v-if="section.error.value || lockError"
      role="alert"
      class="mb-0 text-body-main text-n-ruby-11 text-pretty"
    >
      {{ section.error.value || lockError }}
    </p>

    <template v-if="activeTab === 'customer'">
      <CustomerFields
        v-if="section.draft.value"
        :rows="rows"
        :enabled="enabled"
        :at-limit="atLimit"
        :is-saving="section.saving.value"
        :locking="locking"
        @toggle="toggle"
        @lock="lock"
      />
    </template>

    <section v-else-if="activeTab === 'connectors'" class="max-w-3xl">
      <AppConnections />
    </section>

    <template v-else>
      <CustomerTests
        v-if="section.draft.value"
        v-model:contact="contact"
        :rows="rows"
        :enabled="enabled"
      />
    </template>
  </div>
</template>
