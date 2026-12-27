<script setup>
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDebounceFn } from '@vueuse/core';
import Input from 'dashboard/components-next/input/Input.vue';
import MenuSelect from './MenuSelect.vue';
import Button from 'dashboard/components-next/button/Button.vue';
import Switch from 'dashboard/components-next/switch/Switch.vue';
import { SESSION_OUTCOMES } from '../constants/turns';
import { HANDOFF_REASONS, REPORT_GROUPS } from '../constants/report';

const props = defineProps({
  filters: { type: Object, required: true },
  labels: { type: Array, default: () => [] },
});
const emit = defineEmits(['change']);
const { t } = useI18n();

const SEARCH_DELAY_MS = 400;
const CHANNELS = ['chat', 'email'];
const RANGES = ['7', '30', '90'];
const ALL = 'all';

const search = ref(props.filters.q);
const minCost = ref(props.filters.min_cost);

watch(
  () => props.filters.q,
  value => {
    search.value = value;
  }
);
watch(
  () => props.filters.min_cost,
  value => {
    minCost.value = value;
  }
);

const change = (key, value) => emit('change', { [key]: value });
const changeSearch = useDebounceFn(
  value => change('q', value),
  SEARCH_DELAY_MS
);
const changeMinCost = useDebounceFn(
  value => change('min_cost', value),
  SEARCH_DELAY_MS
);

const withAll = options => [
  { value: ALL, label: t('AI_AGENT.SESSIONS.ALL') },
  ...options,
];
const channelOptions = computed(() =>
  withAll(
    CHANNELS.map(key => ({
      value: key,
      label: t(`AI_AGENT.SESSIONS.CHANNEL.${key}`),
    }))
  )
);
const labelOptions = computed(() =>
  withAll(props.labels.map(({ title }) => ({ value: title, label: title })))
);
const outcomeOptions = computed(() =>
  withAll(
    Object.keys(SESSION_OUTCOMES).map(key => ({
      value: key,
      label: t(`AI_AGENT.SESSIONS.OUTCOME.${key}`),
    }))
  )
);
const rangeOptions = computed(() =>
  RANGES.map(days => ({
    value: days,
    label: t(`AI_AGENT.SESSIONS.RANGE.${days}`),
  }))
);

// The number on the Performance page these chats are behind.
const fromReport = computed(() => {
  const { group, reason } = props.filters;
  if (REPORT_GROUPS.includes(group)) {
    return t(`AI_AGENT.SESSIONS.GROUPS.${group.toUpperCase()}`);
  }
  if (HANDOFF_REASONS[reason]) {
    return t(`AI_AGENT.PERFORMANCE.REASONS.NAMES.${reason.toUpperCase()}`);
  }
  return '';
});

const onSearch = value => {
  search.value = value;
  changeSearch(value);
};
const onMinCost = value => {
  minCost.value = value;
  changeMinCost(value);
};
const onSelect = (key, value) => change(key, value === ALL ? '' : value);
</script>

<template>
  <div class="flex flex-wrap items-end gap-3">
    <Button
      v-if="fromReport"
      color="teal"
      variant="faded"
      size="sm"
      icon="i-lucide-x"
      trailing-icon
      :label="fromReport"
      :aria-label="t('AI_AGENT.SESSIONS.REMOVE_FILTER', { name: fromReport })"
      data-test="report-filter"
      @click="emit('change', { group: '', reason: '' })"
    />
    <div class="w-56">
      <Input
        :model-value="search"
        type="search"
        size="sm"
        :placeholder="t('AI_AGENT.SESSIONS.SEARCH')"
        @update:model-value="onSearch"
      />
    </div>
    <MenuSelect
      :model-value="filters.channel || ALL"
      :options="channelOptions"
      :aria-label="t('AI_AGENT.SESSIONS.CHANNEL_FILTER')"
      data-test="filter-channel"
      @update:model-value="onSelect('channel', $event)"
    />
    <MenuSelect
      :model-value="filters.label || ALL"
      :options="labelOptions"
      :aria-label="t('AI_AGENT.SESSIONS.LABEL_FILTER')"
      data-test="filter-label"
      @update:model-value="onSelect('label', $event)"
    />
    <MenuSelect
      :model-value="filters.outcome || ALL"
      :options="outcomeOptions"
      :aria-label="t('AI_AGENT.SESSIONS.OUTCOME_FILTER')"
      data-test="filter-outcome"
      @update:model-value="onSelect('outcome', $event)"
    />
    <MenuSelect
      :model-value="filters.days"
      :options="rangeOptions"
      :aria-label="t('AI_AGENT.SESSIONS.RANGE_FILTER')"
      data-test="filter-days"
      @update:model-value="change('days', $event)"
    />
    <div class="w-40">
      <Input
        :model-value="minCost"
        type="number"
        size="sm"
        min="0"
        :placeholder="t('AI_AGENT.SESSIONS.MIN_COST')"
        @update:model-value="onMinCost"
      />
    </div>
    <label
      class="flex items-center gap-2 text-body-main text-n-slate-12 text-pretty"
    >
      <Switch
        color="teal"
        :model-value="filters.handoff === 'true'"
        data-test="filter-handoff"
        @update:model-value="change('handoff', $event ? 'true' : '')"
      />
      {{ t('AI_AGENT.SESSIONS.HANDED_OFF_ONLY') }}
    </label>
  </div>
</template>
