<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { STATS_WINDOW_DAYS } from '../constants/stats';
import FieldLabel from './FieldLabel.vue';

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

const statColumns = computed(() =>
  props.stats
    ? ['USED', 'SOLVED', 'HANDED_OFF'].map(key => ({
        key,
        label: t(`AI_AGENT.ITEM_STATS.${key}`),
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
  <div class="overflow-x-auto rounded-xl outline outline-1 outline-n-weak">
    <table
      class="w-full table-fixed border-separate border-spacing-0 text-body-main text-pretty"
    >
      <thead>
        <tr>
          <th
            v-for="column in columns"
            :key="column.key"
            scope="col"
            :title="statColumns.includes(column) ? windowLabel : undefined"
            class="h-10 px-4 font-medium whitespace-nowrap text-label-small text-n-slate-11 bg-n-alpha-1 border-b border-n-weak"
            :class="[
              column.class,
              column.align === 'end' ? 'text-end' : 'text-start',
            ]"
          >
            <FieldLabel
              v-if="column.hint"
              class="!mb-0 !font-medium !text-n-slate-11"
              :icon="column.icon || ''"
              :label="column.label"
              :hint="column.hint"
            />
            <template v-else>{{ column.label }}</template>
          </th>
        </tr>
      </thead>
      <tbody
        class="[&>tr:last-child>td]:border-b-0 [&>tr>td]:border-b [&>tr>td]:border-n-weak"
      >
        <tr v-if="isEmpty">
          <td
            :colspan="columns.length"
            class="px-4 py-6 text-center text-body-main text-n-slate-11 text-balance"
          >
            {{ emptyText }}
          </td>
        </tr>
        <slot v-else />
      </tbody>
    </table>
  </div>
</template>
