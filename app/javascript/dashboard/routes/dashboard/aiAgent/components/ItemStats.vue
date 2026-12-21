<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { STATS_WINDOW_DAYS } from '../constants/stats';

const props = defineProps({
  // { used, solved, handed_off }, or undefined while stats are missing.
  stat: { type: Object, default: undefined },
  layout: {
    type: String,
    default: 'line',
    validator: v => ['cells', 'line'].includes(v),
  },
});

const { t } = useI18n();

const percent = value =>
  value === null || value === undefined
    ? t('AI_AGENT.ITEM_STATS.NONE')
    : t('AI_AGENT.ITEM_STATS.PERCENT', { value: Math.round(value) });

const parts = computed(() => [
  {
    key: 'used',
    icon: 'i-lucide-message-circle',
    label: t('AI_AGENT.ITEM_STATS.USED'),
    value: props.stat ? String(props.stat.used) : t('AI_AGENT.ITEM_STATS.NONE'),
  },
  {
    key: 'solved',
    icon: 'i-lucide-circle-check',
    label: t('AI_AGENT.ITEM_STATS.SOLVED'),
    value: percent(props.stat?.solved),
  },
  {
    key: 'handed_off',
    icon: 'i-lucide-user',
    label: t('AI_AGENT.ITEM_STATS.HANDED_OFF'),
    value: percent(props.stat?.handed_off),
  },
]);
const windowLabel = computed(() =>
  t('AI_AGENT.ITEM_STATS.WINDOW', { days: STATS_WINDOW_DAYS })
);
</script>

<template>
  <template v-if="layout === 'cells'">
    <td
      v-for="part in parts"
      :key="part.key"
      :data-test="`stat-${part.key}`"
      :title="windowLabel"
      class="px-3 py-2.5 text-end whitespace-nowrap tabular-nums text-body-main"
      :class="
        part.value === t('AI_AGENT.ITEM_STATS.NONE')
          ? 'text-n-slate-10'
          : 'text-n-slate-12'
      "
    >
      <span class="sr-only">{{ part.label }}</span>
      {{ part.value }}
    </td>
  </template>
  <span
    v-else
    data-test="item-stats"
    :title="windowLabel"
    class="flex flex-wrap items-center gap-x-2 font-mono text-label-small text-n-slate-11 text-pretty"
  >
    <span class="sr-only">{{ windowLabel }}</span>
    <template v-for="(part, index) in parts" :key="part.key">
      <span v-if="index" aria-hidden="true">·</span>
      <span class="inline-flex items-center gap-1">
        <span class="size-3" :class="[part.icon]" aria-hidden="true" />
        {{ part.label }} {{ part.value }}
      </span>
    </template>
  </span>
</template>
