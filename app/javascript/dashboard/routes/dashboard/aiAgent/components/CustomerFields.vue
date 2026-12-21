<script setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import Switch from 'dashboard/components-next/switch/Switch.vue';
import Label from 'dashboard/components-next/label/Label.vue';
import ItemTable from './ItemTable.vue';
import MenuSelect from './MenuSelect.vue';
import SectionTitle from './SectionTitle.vue';
import { MAX_CUSTOMER_FIELDS } from '../constants/limits';
import {
  FIELD_FILTERS,
  FIELD_GROUPS,
  FORMAT_ICONS,
  SETTERS,
} from '../constants/customerData';

// Every field Magpie can read, grouped by where its value comes from.
// Rows: { key, label, description, custom, group, type, setter, id }.
const props = defineProps({
  rows: { type: Array, required: true },
  enabled: { type: Array, required: true },
  atLimit: { type: Boolean, default: false },
  isSaving: { type: Boolean, default: false },
  // The key of a field whose lock is being saved.
  locking: { type: String, default: '' },
});
const emit = defineEmits(['toggle', 'lock']);
const { t } = useI18n();

const search = ref('');
const filter = ref('all');

const filterOptions = computed(() =>
  FIELD_FILTERS.map(value => ({
    value,
    label: t(`AI_AGENT.DATA.FILTERS.${value.toUpperCase()}`),
  }))
);
const lockOptions = computed(() =>
  ['anyone', 'locked'].map(value => ({
    value,
    label: t(`AI_AGENT.DATA.SETTERS.${value.toUpperCase()}`),
    icon: SETTERS[value],
  }))
);

const isOn = row => props.enabled.includes(row.key);

const shown = computed(() => {
  const needle = search.value.trim().toLowerCase();
  return props.rows.filter(row => {
    if (filter.value === 'on' && !isOn(row)) return false;
    if (filter.value === 'off' && isOn(row)) return false;
    if (!needle) return true;
    return `${row.label} ${row.description}`.toLowerCase().includes(needle);
  });
});
const groups = computed(() =>
  FIELD_GROUPS.map(group => ({
    ...group,
    rows: shown.value.filter(row => row.group === group.key),
  })).filter(group => group.rows.length)
);

const columns = computed(() => [
  {
    key: 'name',
    label: t('AI_AGENT.DATA.COLUMNS.NAME'),
    icon: 'i-lucide-text',
  },
  {
    key: 'format',
    label: t('AI_AGENT.DATA.COLUMNS.FORMAT'),
    icon: 'i-lucide-shapes',
    class: 'w-36',
  },
  {
    key: 'setter',
    label: t('AI_AGENT.DATA.COLUMNS.SETTER'),
    icon: 'i-lucide-shield',
    hint: t('AI_AGENT.DATA.COLUMNS.SETTER_HINT'),
    class: 'w-64',
  },
]);
const trail = computed(() => [
  {
    key: 'on',
    label: t('AI_AGENT.DATA.COLUMNS.ON'),
    icon: 'i-lucide-power',
    align: 'end',
    class: 'w-20',
  },
]);

const formatIcon = type => FORMAT_ICONS[type] ?? FORMAT_ICONS.text;
const formatLabel = type =>
  t(
    `AI_AGENT.DATA.FORMATS.${(FORMAT_ICONS[type] ? type : 'text').toUpperCase()}`
  );
</script>

<template>
  <div class="flex flex-col gap-6">
    <div class="flex flex-wrap items-center gap-3">
      <label
        class="flex items-center gap-2 h-9 px-3 w-72 max-w-full rounded-lg bg-n-alpha-1 outline outline-1 -outline-offset-1 outline-n-weak focus-within:outline-n-teal-8"
      >
        <span
          class="i-lucide-search size-4 shrink-0 text-n-slate-10"
          aria-hidden="true"
        />
        <input
          v-model="search"
          type="search"
          :placeholder="t('AI_AGENT.DATA.SEARCH')"
          :aria-label="t('AI_AGENT.DATA.SEARCH')"
          class="reset-base flex-1 min-w-0 bg-transparent border-0 outline-none text-body-main text-n-slate-12 placeholder:text-n-slate-10"
        />
      </label>
      <div class="w-36">
        <MenuSelect
          v-model="filter"
          block
          :options="filterOptions"
          :aria-label="t('AI_AGENT.DATA.FILTER')"
        />
      </div>
      <span
        class="ms-auto flex items-center gap-2 text-body-main tabular-nums"
        :class="atLimit ? 'text-n-ruby-11' : 'text-n-slate-11'"
      >
        <span
          class="i-lucide-power size-4 shrink-0"
          :class="atLimit ? 'text-n-ruby-10' : 'text-n-teal-10'"
          aria-hidden="true"
        />
        {{
          t('AI_AGENT.DATA.COUNT', {
            n: enabled.length,
            max: MAX_CUSTOMER_FIELDS,
          })
        }}
      </span>
    </div>

    <p v-if="!groups.length" class="mb-0 text-body-main text-n-slate-10">
      {{ t('AI_AGENT.DATA.NO_MATCH') }}
    </p>

    <section
      v-for="group in groups"
      :key="group.key"
      class="flex flex-col gap-3"
      :data-group="group.key"
    >
      <SectionTitle
        :icon="group.icon"
        :title="t(`AI_AGENT.DATA.GROUPS.${group.key.toUpperCase()}`)"
      >
        <span class="text-body-main font-normal text-n-slate-10 tabular-nums">
          {{ group.rows.length }}
        </span>
      </SectionTitle>
      <ItemTable :lead="columns" :trail="trail" :stats="false">
        <tr
          v-for="row in group.rows"
          :key="row.key"
          class="hover:bg-n-alpha-1"
          :data-field="row.key"
        >
          <td class="px-3 py-2.5 align-top">
            <div class="flex flex-col min-w-0 gap-0.5">
              <span class="flex items-center gap-2">
                <span class="font-medium text-n-slate-12">{{ row.label }}</span>
                <Label
                  v-if="row.custom"
                  compact
                  :label="t('AI_AGENT.DATA.CUSTOM_BADGE')"
                />
              </span>
              <span v-if="row.description" class="text-n-slate-11">
                {{ row.description }}
              </span>
            </div>
          </td>
          <td class="px-3 py-2.5 align-top">
            <span class="flex items-center gap-2 h-6 text-n-slate-12">
              <span
                class="size-4 shrink-0 text-n-slate-10"
                :class="formatIcon(row.type)"
                aria-hidden="true"
              />
              {{ formatLabel(row.type) }}
            </span>
          </td>
          <td class="px-3 py-1.5 align-top">
            <MenuSelect
              v-if="row.setter === 'anyone' || row.setter === 'locked'"
              block
              :model-value="row.setter"
              :options="lockOptions"
              :disabled="locking === row.key"
              :aria-label="t('AI_AGENT.DATA.SETTER_LABEL', { name: row.label })"
              @update:model-value="emit('lock', row, $event === 'locked')"
            />
            <span v-else class="flex items-center gap-2 h-7 text-n-slate-10">
              <span
                class="size-4 shrink-0 text-n-slate-9"
                :class="SETTERS[row.setter]"
                aria-hidden="true"
              />
              {{ t(`AI_AGENT.DATA.SETTERS.${row.setter.toUpperCase()}`) }}
            </span>
          </td>
          <td class="px-3 py-2.5 align-top">
            <span
              class="flex justify-end h-6 items-center"
              :title="
                atLimit && !isOn(row)
                  ? t('AI_AGENT.DATA.AT_LIMIT', { max: MAX_CUSTOMER_FIELDS })
                  : undefined
              "
            >
              <Switch
                color="teal"
                :model-value="isOn(row)"
                :disabled="isSaving || (atLimit && !isOn(row))"
                :aria-label="t('AI_AGENT.DATA.USE_LABEL', { name: row.label })"
                @update:model-value="emit('toggle', row.key, $event)"
              />
            </span>
          </td>
        </tr>
      </ItemTable>
    </section>
  </div>
</template>
