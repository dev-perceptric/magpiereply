<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import ContactPicker from './ContactPicker.vue';
import ItemTable from './ItemTable.vue';
import MenuSelect from './MenuSelect.vue';
import SectionTitle from './SectionTitle.vue';
import {
  FIELD_GROUPS,
  READ_STATUSES,
  SYSTEM_FIELD_KEYS,
} from '../constants/customerData';

// What Magpie reads for one contact, with the draft settings, and how much of
// it a visitor could have typed when they haven't passed the identity check.
const props = defineProps({
  rows: { type: Array, required: true },
  enabled: { type: Array, required: true },
});
const contact = defineModel('contact', { type: Object, default: null });
const { t } = useI18n();

const verified = ref('verified');
const values = ref({});
const loading = ref(false);
const error = ref('');
let run = 0;

const verifyOptions = computed(() => [
  {
    value: 'verified',
    label: t('AI_AGENT.DATA.TESTS.VERIFIED'),
    icon: 'i-lucide-shield-check',
  },
  {
    value: 'not_verified',
    label: t('AI_AGENT.DATA.TESTS.NOT_VERIFIED'),
    icon: 'i-lucide-shield-off',
  },
]);

const load = async () => {
  run += 1;
  const mine = run;
  error.value = '';
  values.value = {};
  if (!contact.value) {
    loading.value = false;
    return;
  }
  loading.value = true;
  try {
    const { data } = await aiAgentAPI.previewCustomer(contact.value.id, true);
    if (mine === run) values.value = data.values ?? {};
  } catch (caught) {
    if (mine !== run) return;
    error.value = caught?.response?.data?.error || t('AI_AGENT.TRAIN.ERROR');
  } finally {
    if (mine === run) loading.value = false;
  }
};

onMounted(load);
watch(contact, load);

// A visitor without the identity check could have typed this value.
const visitorCanSet = row =>
  (row.group === 'people' &&
    !row.custom &&
    !SYSTEM_FIELD_KEYS.includes(row.key)) ||
  row.setter === 'anyone';

const statusOf = row => {
  if (!props.enabled.includes(row.key)) return 'off';
  if (row.group === 'visit') return 'visit';
  if (values.value[row.key] == null) return 'empty';
  if (verified.value !== 'verified' && visitorCanSet(row)) return 'unchecked';
  return 'sent';
};

const groupIcon = Object.fromEntries(
  FIELD_GROUPS.map(group => [group.key, group.icon])
);
// Fields Magpie reads first, then the empty ones, then those switched off.
const STATUS_ORDER = ['sent', 'unchecked', 'visit', 'empty', 'off'];
const reads = computed(() =>
  props.rows
    .map(row => ({
      ...row,
      status: statusOf(row),
      value: values.value[row.key] ?? null,
    }))
    .sort(
      (a, b) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status)
    )
);
const counts = computed(() =>
  reads.value.reduce((tally, row) => {
    tally[row.status] = (tally[row.status] ?? 0) + 1;
    return tally;
  }, {})
);
const summary = computed(() =>
  ['sent', 'unchecked', 'empty', 'off']
    .filter(status => counts.value[status])
    .map(status => ({
      status,
      icon: READ_STATUSES[status].icon,
      text: t(`AI_AGENT.DATA.TESTS.COUNTS.${status.toUpperCase()}`, {
        n: counts.value[status],
      }),
    }))
);

const columns = computed(() => [
  {
    key: 'field',
    label: t('AI_AGENT.DATA.TESTS.COLUMNS.FIELD'),
    icon: 'i-lucide-text',
    class: 'w-72',
  },
  {
    key: 'value',
    label: t('AI_AGENT.DATA.TESTS.COLUMNS.VALUE'),
    icon: 'i-lucide-quote',
  },
  {
    key: 'status',
    label: t('AI_AGENT.DATA.TESTS.COLUMNS.STATUS'),
    icon: 'i-lucide-circle-check',
    class: 'w-56',
  },
]);
</script>

<template>
  <div class="flex flex-col gap-6">
    <div class="flex flex-wrap items-center gap-3">
      <span class="text-body-main text-n-slate-11">
        {{ t('AI_AGENT.DATA.TESTS.TEST_AS') }}
      </span>
      <div class="w-80 max-w-full">
        <ContactPicker v-model="contact" />
      </div>
      <div class="w-44">
        <MenuSelect
          v-model="verified"
          block
          :options="verifyOptions"
          :aria-label="t('AI_AGENT.DATA.TESTS.VERIFY_LABEL')"
        />
      </div>
      <span
        class="ms-auto inline-flex items-center gap-2 text-body-main text-n-slate-11"
      >
        <span class="i-lucide-eye size-4 text-n-teal-10" aria-hidden="true" />
        {{ t('AI_AGENT.DATA.TESTS.USES_DRAFT') }}
      </span>
    </div>

    <p v-if="!contact" class="mb-0 text-body-main text-n-slate-10 text-pretty">
      {{ t('AI_AGENT.DATA.TESTS.PICK') }}
    </p>
    <p
      v-else-if="error"
      role="alert"
      class="mb-0 text-body-main text-n-ruby-11 text-pretty"
    >
      {{ error }}
    </p>
    <p
      v-else-if="loading"
      class="mb-0 text-body-main text-n-slate-10 text-pretty"
    >
      {{ t('AI_AGENT.DATA.TESTS.LOADING') }}
    </p>
    <template v-else>
      <div
        class="flex flex-wrap items-center gap-x-6 gap-y-2 py-3 border-y border-n-weak text-body-main text-n-slate-12"
      >
        <span
          v-for="item in summary"
          :key="item.status"
          class="inline-flex items-center gap-2"
          :data-summary="item.status"
        >
          <span
            class="size-4 shrink-0"
            :class="[
              item.icon,
              item.status === 'sent' ? 'text-n-teal-10' : 'text-n-slate-10',
            ]"
            aria-hidden="true"
          />
          {{ item.text }}
        </span>
        <span
          class="inline-flex items-center gap-2 text-n-slate-11 text-pretty"
        >
          <span
            class="size-4 shrink-0"
            :class="
              verified === 'verified'
                ? 'i-lucide-shield-check text-n-teal-10'
                : 'i-lucide-shield-off text-n-amber-10'
            "
            aria-hidden="true"
          />
          {{
            verified === 'verified'
              ? t('AI_AGENT.DATA.TESTS.SIGNED_IN')
              : t('AI_AGENT.DATA.TESTS.NOT_SIGNED_IN')
          }}
        </span>
      </div>

      <section class="flex flex-col gap-3">
        <SectionTitle
          icon="i-lucide-database"
          :title="t('AI_AGENT.DATA.TESTS.READS')"
        />
        <ItemTable :lead="columns" :stats="false">
          <tr
            v-for="row in reads"
            :key="row.key"
            class="hover:bg-n-alpha-1"
            :data-read="row.key"
          >
            <td class="px-3 py-2.5">
              <span class="flex items-center gap-2 font-medium text-n-slate-12">
                <span
                  class="size-4 shrink-0 text-n-slate-10"
                  :class="groupIcon[row.group]"
                  aria-hidden="true"
                />
                {{ row.label }}
              </span>
            </td>
            <td class="px-3 py-2.5 break-words">
              <span v-if="row.value" class="text-n-slate-12">
                {{ row.value }}
              </span>
              <span v-else class="text-n-slate-10">
                {{ t('AI_AGENT.DATA.TESTS.NO_VALUE') }}
              </span>
            </td>
            <td class="px-3 py-2.5">
              <span
                class="inline-flex items-center gap-1 px-1.5 h-6 rounded-md text-label-small whitespace-nowrap"
                :class="READ_STATUSES[row.status].tone"
              >
                <span
                  class="size-3 shrink-0"
                  :class="READ_STATUSES[row.status].icon"
                  aria-hidden="true"
                />
                {{
                  t(`AI_AGENT.DATA.TESTS.STATUS.${row.status.toUpperCase()}`)
                }}
              </span>
            </td>
          </tr>
        </ItemTable>
      </section>
    </template>
  </div>
</template>
