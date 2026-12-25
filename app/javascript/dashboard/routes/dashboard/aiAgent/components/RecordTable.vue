<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import ItemTable from './ItemTable.vue';

// What a test lookup found: one record as field and value, or a list with a column per field.
const props = defineProps({ record: { type: Object, required: true } });

const { t, locale } = useI18n();
const DATE = /^\d{4}-\d{2}-\d{2}T/;

const list = computed(() => Object.values(props.record).find(Array.isArray));
const labelOf = key =>
  t(`AI_AGENT.CONNECTORS.RECORD_FIELDS.${key.toUpperCase()}`);
const shown = value => {
  if (value === null || value === '') return '—';
  if (!DATE.test(value)) return String(value);
  return new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium' }).format(
    new Date(value)
  );
};

const columns = computed(() =>
  list.value
    ? Object.keys(list.value[0] ?? {}).map(key => ({
        key,
        label: labelOf(key),
      }))
    : [
        { key: 'field', label: t('AI_AGENT.CONNECTORS.COLUMNS.FIELD') },
        { key: 'value', label: t('AI_AGENT.CONNECTORS.COLUMNS.VALUE') },
      ]
);
const rows = computed(() =>
  list.value
    ? list.value.map(row => Object.values(row).map(shown))
    : Object.entries(props.record).map(([key, value]) => [
        labelOf(key),
        shown(value),
      ])
);
</script>

<template>
  <p
    v-if="list && !list.length"
    class="m-0 text-body-main text-n-slate-11 text-pretty"
  >
    {{ t('AI_AGENT.CONNECTORS.NO_RECORDS') }}
  </p>
  <ItemTable v-else :lead="columns">
    <tr v-for="(row, index) in rows" :key="index">
      <td
        v-for="(cell, cellIndex) in row"
        :key="cellIndex"
        class="px-3 py-2.5 text-n-slate-12 break-words"
      >
        {{ cell }}
      </td>
    </tr>
  </ItemTable>
</template>
