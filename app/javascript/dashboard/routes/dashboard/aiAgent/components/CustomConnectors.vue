<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import Label from 'dashboard/components-next/label/Label.vue';
import Switch from 'dashboard/components-next/switch/Switch.vue';
import { READ_METHOD } from '../constants/connectors';
import ItemTable from './ItemTable.vue';

// The team's own APIs. The switch takes effect right away.
defineProps({
  connectors: { type: Array, required: true },
  saving: { type: Number, default: null },
});
const emit = defineEmits(['toggle']);

const { t } = useI18n();

const lead = computed(() => [
  {
    key: 'name',
    label: t('AI_AGENT.CONNECTORS.COLUMNS.NAME'),
    icon: 'i-lucide-type',
  },
]);
const trail = computed(() => [
  {
    key: 'fields',
    label: t('AI_AGENT.CONNECTORS.COLUMNS.FIELDS'),
    icon: 'i-lucide-braces',
    class: 'w-44',
  },
  {
    key: 'on',
    label: t('AI_AGENT.CONNECTORS.COLUMNS.ON'),
    icon: 'i-lucide-toggle-right',
    align: 'end',
    class: 'w-24',
  },
]);
</script>

<template>
  <ItemTable :lead="lead" :trail="trail">
    <tr
      v-for="connector in connectors"
      :key="connector.id"
      :data-test="`connector-${connector.id}`"
      class="transition-colors duration-100 hover:bg-n-alpha-1"
    >
      <td class="px-3 py-2.5">
        <div class="flex items-center gap-3">
          <span
            class="grid place-content-center size-8 shrink-0 rounded-lg bg-n-teal-3 text-n-teal-11"
            aria-hidden="true"
          >
            <span class="i-lucide-code size-4" />
          </span>
          <div class="flex flex-col items-start min-w-0 gap-0.5">
            <router-link
              :to="{
                name: 'ai_agent_connector',
                params: { connectorId: connector.id },
              }"
              class="max-w-full font-medium text-n-slate-12 truncate hover:underline"
            >
              {{ connector.name }}
            </router-link>
            <Label
              v-if="connector.last_error"
              v-tooltip.top="connector.last_error"
              :label="t('AI_AGENT.CONNECTORS.LAST_FAILED')"
              color="ruby"
              compact
            />
            <Label
              v-if="connector.sounds_like"
              v-tooltip.top="t('AI_AGENT.CONNECTORS.SOUNDS_LIKE_HINT')"
              :label="
                t('AI_AGENT.CONNECTORS.SOUNDS_LIKE', {
                  name: connector.sounds_like,
                })
              "
              color="amber"
              compact
            />
          </div>
        </div>
      </td>
      <td class="px-3 py-2.5 text-n-slate-11 text-pretty">
        {{
          connector.method === READ_METHOD
            ? t('AI_AGENT.CONNECTORS.FIELD_COUNT', connector.fields.length)
            : t('AI_AGENT.CONNECTORS.NEEDS_APPROVAL')
        }}
      </td>
      <td class="px-3 py-2.5">
        <div class="flex justify-end">
          <Switch
            :model-value="connector.enabled"
            color="teal"
            :aria-label="
              t('AI_AGENT.CONNECTORS.TOGGLE', { name: connector.name })
            "
            :disabled="saving === connector.id"
            @update:model-value="emit('toggle', connector, $event)"
          />
        </div>
      </td>
    </tr>
  </ItemTable>
</template>
