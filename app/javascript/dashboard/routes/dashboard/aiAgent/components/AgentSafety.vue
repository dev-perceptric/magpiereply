<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import Switch from 'dashboard/components-next/switch/Switch.vue';
import { COSTS } from '../constants/agentSettings';

const props = defineProps({
  agent: { type: Object, required: true },
  isSaving: { type: Boolean, default: false },
});
const emit = defineEmits(['change']);
const { t } = useI18n();

const rows = computed(() => [
  {
    key: 'moderation',
    cost: COSTS.moderation,
    on: props.agent.moderation === 'on',
    value: on => (on ? 'on' : 'off'),
  },
  {
    key: 'message_review',
    cost: COSTS.message_review,
    on: props.agent.message_review,
    value: on => on,
  },
  {
    key: 'tool_review',
    cost: COSTS.tool_review,
    on: props.agent.tool_review,
    value: on => on,
  },
]);
</script>

<template>
  <ul class="flex flex-col gap-3 p-0 m-0 list-none">
    <li
      v-for="row in rows"
      :key="row.key"
      class="flex items-center gap-3 p-3 rounded-lg bg-n-solid-1 outline outline-1 outline-n-weak"
    >
      <div class="flex flex-col flex-1 gap-0.5">
        <span class="text-body-main font-medium text-n-slate-12 text-pretty">
          {{ t(`AI_AGENT.AGENT.SAFETY.${row.key.toUpperCase()}.LABEL`) }}
        </span>
        <span class="text-body-main text-n-slate-11 text-pretty">
          {{ t(`AI_AGENT.AGENT.SAFETY.${row.key.toUpperCase()}.HINT`) }}
        </span>
        <span class="text-label-small text-n-slate-11 text-pretty">
          {{ t('AI_AGENT.AGENT.BEHAVIOR.COST', { cost: `$${row.cost}` }) }}
        </span>
      </div>
      <Switch
        color="teal"
        :model-value="row.on"
        :disabled="isSaving"
        :aria-label="t(`AI_AGENT.AGENT.SAFETY.${row.key.toUpperCase()}.LABEL`)"
        @update:model-value="emit('change', { [row.key]: row.value($event) })"
      />
    </li>
  </ul>
</template>
