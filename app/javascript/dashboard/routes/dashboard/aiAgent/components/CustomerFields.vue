<script setup>
import { useI18n } from 'vue-i18n';
import Switch from 'dashboard/components-next/switch/Switch.vue';
import Label from 'dashboard/components-next/label/Label.vue';
import { MAX_CUSTOMER_FIELDS } from '../constants/limits';

defineProps({
  rows: { type: Array, required: true },
  enabled: { type: Array, required: true },
  atLimit: { type: Boolean, default: false },
  isSaving: { type: Boolean, default: false },
});
const emit = defineEmits(['toggle']);
const { t } = useI18n();

// The description sits under each custom name, so the table fits beside the preview.
const COLUMNS = ['NAME', 'USE'];
</script>

<template>
  <div
    class="overflow-x-auto rounded-xl outline outline-1 outline-n-weak bg-n-solid-1"
  >
    <table class="w-full text-start text-body-main text-pretty">
      <thead>
        <tr class="border-b border-n-weak">
          <th
            v-for="column in COLUMNS"
            :key="column"
            scope="col"
            class="px-4 py-3 text-start text-label-small font-medium text-n-slate-11 whitespace-nowrap"
          >
            {{ t(`AI_AGENT.DATA.COLUMNS.${column}`) }}
          </th>
        </tr>
      </thead>
      <tbody class="divide-y divide-n-weak">
        <tr v-for="row in rows" :key="row.key">
          <td class="px-4 py-3">
            <span class="flex items-center gap-2">
              <span class="font-medium text-n-slate-12">{{ row.label }}</span>
              <Label
                v-if="row.custom"
                compact
                :label="t('AI_AGENT.DATA.CUSTOM_BADGE')"
              />
            </span>
            <span
              v-if="row.custom && row.description"
              class="block text-n-slate-11"
            >
              {{ row.description }}
            </span>
          </td>
          <td class="px-4 py-3">
            <span
              class="inline-flex"
              :title="
                atLimit && !enabled.includes(row.key)
                  ? t('AI_AGENT.DATA.AT_LIMIT', { max: MAX_CUSTOMER_FIELDS })
                  : undefined
              "
            >
              <Switch
                color="teal"
                :model-value="enabled.includes(row.key)"
                :disabled="isSaving || (atLimit && !enabled.includes(row.key))"
                :aria-label="t('AI_AGENT.DATA.USE_LABEL', { name: row.label })"
                @update:model-value="emit('toggle', row.key, $event)"
              />
            </span>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
