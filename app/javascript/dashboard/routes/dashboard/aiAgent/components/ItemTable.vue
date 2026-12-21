<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { STATS_WINDOW_DAYS } from '../constants/stats';

// A list of items as a table, with Used, Solved and Handed off columns
// between the leading and trailing columns. Rows go in the default slot;
// ItemStats with layout="cells" fills the stats cells.
const props = defineProps({
  // [{ key, label, hint?, class? }]
  lead: { type: Array, required: true },
  trail: { type: Array, default: () => [] },
  stats: { type: Boolean, default: true },
  isEmpty: { type: Boolean, default: false },
  emptyText: { type: String, default: '' },
});

const { t } = useI18n();

const STAT_ICONS = {
  USED: 'i-lucide-message-circle',
  SOLVED: 'i-lucide-circle-check',
  HANDED_OFF: 'i-lucide-user-round',
};

const statColumns = computed(() =>
  props.stats
    ? ['USED', 'SOLVED', 'HANDED_OFF'].map(key => ({
        key,
        label: t(`AI_AGENT.ITEM_STATS.${key}`),
        icon: STAT_ICONS[key],
        align: 'end',
        class: 'w-28',
      }))
    : []
);
const columns = computed(() => [
  ...props.lead,
  ...statColumns.value,
  ...props.trail,
]);
const windowLabel = computed(() =>
  t('AI_AGENT.ITEM_STATS.WINDOW', { days: STATS_WINDOW_DAYS })
);
</script>

<template>
  <!-- Open, Notion-like grid: no card, no header fill; thin row and column
  lines, light header labels with an icon each. -->
  <div class="overflow-x-auto border-y border-n-weak">
    <table
      class="w-full table-fixed border-separate border-spacing-0 text-body-main text-pretty"
    >
      <thead>
        <tr class="[&>th:last-child]:border-e-0">
          <th
            v-for="column in columns"
            :key="column.key"
            scope="col"
            :title="statColumns.includes(column) ? windowLabel : undefined"
            class="h-9 px-3 font-normal whitespace-nowrap text-body-main text-n-slate-10 border-b border-e border-n-weak"
            :class="column.class"
          >
            <span
              class="flex items-center gap-1.5"
              :class="column.align === 'end' ? 'justify-end' : 'justify-start'"
            >
              <span
                v-if="column.icon"
                class="size-3.5 shrink-0"
                :class="column.icon"
                aria-hidden="true"
              />
              {{ column.label }}
              <span
                v-if="column.hint"
                v-tooltip.top="column.hint"
                role="img"
                tabindex="0"
                :aria-label="column.hint"
                class="i-lucide-info size-3.5 shrink-0 text-n-slate-9 cursor-help outline-none focus-visible:text-n-teal-10"
              />
            </span>
          </th>
        </tr>
      </thead>
      <tbody
        class="[&>tr:last-child>td]:border-b-0 [&>tr>td]:border-b [&>tr>td]:border-e [&>tr>td:last-child]:border-e-0 [&>tr>td]:border-n-weak"
      >
        <tr v-if="isEmpty">
          <td
            :colspan="columns.length"
            class="px-3 py-5 text-start text-body-main text-n-slate-10"
          >
            {{ emptyText }}
          </td>
        </tr>
        <slot v-else />
      </tbody>
    </table>
  </div>
</template>
