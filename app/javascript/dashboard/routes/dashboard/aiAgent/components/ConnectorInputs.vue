<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import Input from 'dashboard/components-next/input/Input.vue';
import { INPUT_KINDS, inputLabel } from '../constants/connectorInputs';
import FieldLabel from './FieldLabel.vue';
import MenuSelect from './MenuSelect.vue';

// The details Magpie asks the customer for: one row for each {{placeholder}} in the request.
defineProps({ inputs: { type: Array, required: true } });
const emit = defineEmits(['change']);

const { t } = useI18n();
const kinds = computed(() =>
  INPUT_KINDS.map(kind => ({
    value: kind,
    label: t(`AI_AGENT.CONNECTORS.INPUT_KINDS.${kind.toUpperCase()}`),
  }))
);
</script>

<template>
  <div>
    <FieldLabel
      icon="i-lucide-message-circle-question"
      :label="t('AI_AGENT.CONNECTORS.FIELDS.INPUTS')"
      :hint="t('AI_AGENT.CONNECTORS.HINTS.INPUTS')"
    />
    <ul class="reset-base list-none flex flex-col gap-3 p-0 m-0">
      <li
        v-for="input in inputs"
        :key="input.name"
        :data-test="`input-${input.name}`"
        class="grid grid-cols-1 items-center gap-2 sm:grid-cols-[10rem_1fr_8rem]"
      >
        <code
          class="font-mono text-label-small text-n-slate-12 truncate"
          :title="input.name"
        >
          {{ input.name }}
        </code>
        <Input
          :model-value="input.ask"
          :aria-label="
            t('AI_AGENT.CONNECTORS.INPUT_ASK', { name: inputLabel(input.name) })
          "
          :placeholder="t('AI_AGENT.CONNECTORS.PLACEHOLDERS.INPUT_ASK')"
          @update:model-value="emit('change', input.name, { ask: $event })"
        />
        <MenuSelect
          block
          tall
          :model-value="input.kind"
          :options="kinds"
          :aria-label="
            t('AI_AGENT.CONNECTORS.INPUT_KIND', {
              name: inputLabel(input.name),
            })
          "
          @update:model-value="emit('change', input.name, { kind: $event })"
        />
      </li>
    </ul>
  </div>
</template>
