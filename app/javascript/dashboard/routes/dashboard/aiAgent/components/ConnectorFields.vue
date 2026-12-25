<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import Switch from 'dashboard/components-next/switch/Switch.vue';
import ItemTable from './ItemTable.vue';

// Every field an API answered with, and whether Magpie may read it.
defineProps({
  fields: { type: Array, required: true },
  picked: { type: Array, required: true },
});
const emit = defineEmits(['toggle']);

const { t } = useI18n();

const lead = computed(() => [
  {
    key: 'field',
    label: t('AI_AGENT.CONNECTORS.COLUMNS.FIELD'),
    icon: 'i-lucide-braces',
  },
  {
    key: 'sample',
    label: t('AI_AGENT.CONNECTORS.COLUMNS.SAMPLE'),
    icon: 'i-lucide-type',
  },
]);
const trail = computed(() => [
  {
    key: 'visible',
    label: t('AI_AGENT.CONNECTORS.COLUMNS.VISIBLE'),
    icon: 'i-lucide-eye',
    align: 'end',
    class: 'w-40',
  },
]);
</script>

<template>
  <ItemTable :lead="lead" :trail="trail">
    <tr
      v-for="field in fields"
      :key="field.path"
      :data-test="`field-${field.path}`"
    >
      <td class="px-3 py-2.5">
        <code class="font-mono text-label-small text-n-slate-12 break-all">
          {{ field.path }}
        </code>
      </td>
      <td class="px-3 py-2.5 text-n-slate-11 break-words">
        {{ field.sample }}
      </td>
      <td class="px-3 py-2.5">
        <div class="flex justify-end">
          <Switch
            :model-value="picked.includes(field.path)"
            color="teal"
            :aria-label="field.path"
            @update:model-value="emit('toggle', field.path, $event)"
          />
        </div>
      </td>
    </tr>
  </ItemTable>
</template>
