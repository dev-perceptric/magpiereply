<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from 'dashboard/components-next/button/Button.vue';
import Input from 'dashboard/components-next/input/Input.vue';
import MenuSelect from './MenuSelect.vue';
import {
  FIELD_CHANNEL,
  conditionProblem,
  opsFor,
  valueOptions,
} from '../constants/conditions';
import { MAX_CONDITION_VALUE } from '../constants/limits';

const props = defineProps({
  condition: { type: Object, required: true },
  // { attributes: [{ field, label, values }], customer: [{ field, label }] }
  fields: { type: Object, required: true },
  number: { type: Number, required: true },
  canRemove: { type: Boolean, default: true },
});
const emit = defineEmits(['change', 'remove']);
const { t } = useI18n();

const option = f => ({ value: f.field, label: f.label });
const fieldGroups = computed(() => [
  {
    label: t('AI_AGENT.ESCALATION.CONDITION.GROUP_ATTRIBUTES'),
    options: props.fields.attributes.map(option),
  },
  {
    label: t('AI_AGENT.ESCALATION.CONDITION.GROUP_CUSTOMER'),
    options: props.fields.customer.map(option),
  },
  {
    label: t('AI_AGENT.ESCALATION.CONDITION.GROUP_CHANNEL'),
    options: [
      {
        value: FIELD_CHANNEL,
        label: t('AI_AGENT.ESCALATION.CONDITION.CHANNEL'),
      },
    ],
  },
]);

const problem = computed(() => conditionProblem(props.condition, props.fields));
const fieldGone = computed(() => problem.value === 'GONE');

// A field no longer offered stays selectable in its own row, so the row doesn't look blank.
const groups = computed(() =>
  fieldGone.value
    ? [
        ...fieldGroups.value,
        {
          label: props.condition.field,
          options: [
            { value: props.condition.field, label: props.condition.field },
          ],
        },
      ]
    : fieldGroups.value
);

const opOptions = computed(() =>
  opsFor(props.condition.field).map(op => ({
    value: op,
    label: t(`AI_AGENT.ESCALATION.CONDITION.OPS.${op.toUpperCase()}`),
  }))
);
const values = computed(() =>
  props.condition.field
    ? valueOptions(props.condition.field, props.fields)
    : null
);

const change = patch => emit('change', { ...props.condition, ...patch });
// A new field starts over: its operators and values are not the old field's.
const pickField = field => change({ field, op: 'is', value: '' });
</script>

<template>
  <div class="flex flex-col gap-1">
    <div class="flex flex-wrap items-center gap-2">
      <MenuSelect
        :model-value="condition.field"
        :groups="groups"
        :placeholder="t('AI_AGENT.ESCALATION.CONDITION.PICK_FIELD')"
        :aria-label="t('AI_AGENT.ESCALATION.CONDITION.FIELD')"
        :error="
          fieldGone ? t('AI_AGENT.ESCALATION.CONDITION.PROBLEMS.GONE') : ''
        "
        @update:model-value="pickField"
      />
      <MenuSelect
        :model-value="condition.op"
        :options="opOptions"
        :disabled="!condition.field || fieldGone"
        :aria-label="t('AI_AGENT.ESCALATION.CONDITION.OPERATOR')"
        @update:model-value="change({ op: $event })"
      />
      <MenuSelect
        v-if="values"
        :model-value="condition.value"
        :options="values"
        :placeholder="t('AI_AGENT.ESCALATION.CONDITION.PICK_VALUE')"
        :aria-label="t('AI_AGENT.ESCALATION.CONDITION.VALUE')"
        @update:model-value="change({ value: $event })"
      />
      <div v-else class="flex-1 min-w-32">
        <Input
          :model-value="condition.value"
          size="sm"
          :disabled="!condition.field || fieldGone"
          :aria-label="t('AI_AGENT.ESCALATION.CONDITION.VALUE')"
          :maxlength="MAX_CONDITION_VALUE"
          @update:model-value="change({ value: $event })"
        />
      </div>
      <Button
        type="button"
        icon="i-lucide-x"
        size="sm"
        variant="ghost"
        color="slate"
        :disabled="!canRemove"
        :aria-label="
          t('AI_AGENT.ESCALATION.EDITOR.REMOVE_CONDITION', { number })
        "
        @click="emit('remove')"
      />
    </div>
    <p
      v-if="problem === 'GONE' || problem === 'VALUE_GONE'"
      role="alert"
      class="mb-0 text-label-small text-n-ruby-11 text-pretty"
    >
      {{ t(`AI_AGENT.ESCALATION.CONDITION.PROBLEMS.${problem}`) }}
    </p>
  </div>
</template>
