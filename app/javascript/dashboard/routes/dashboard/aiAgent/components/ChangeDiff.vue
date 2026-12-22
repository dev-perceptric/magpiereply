<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import {
  changedFields,
  fieldLabel,
  itemFields,
  itemName,
  stepLines,
  valueText,
} from '../helpers/changeText';

// What one AI draft does: the whole item for a new or removed one, or each field
// that changes, before and after.
const props = defineProps({
  change: { type: Object, required: true },
  // The names of items a draft points to, by list and then id.
  names: { type: Object, default: () => ({}) },
});
const { t } = useI18n();

const isUpdate = computed(() => props.change.op === 'update');
const item = computed(() => props.change.value ?? props.change.before ?? {});
const name = computed(() => itemName(props.change));

const sideOf = (label, field, value) => ({
  label,
  text: valueText(t, field, value, props.names),
  steps: field === 'steps' ? stepLines(t, value) : [],
});

const fields = computed(() => {
  const { section, before, value } = props.change;
  const shown = isUpdate.value
    ? changedFields(props.change)
    : itemFields(item.value);
  return shown.map(field => ({
    key: field,
    label: t(fieldLabel(section, field)),
    sides: isUpdate.value
      ? [
          sideOf(t('AI_AGENT.REVIEW.BEFORE'), field, before?.[field]),
          sideOf(t('AI_AGENT.REVIEW.AFTER'), field, value[field]),
        ]
      : [sideOf('', field, item.value[field])],
  }));
});
</script>

<template>
  <div class="flex flex-col gap-2 min-w-0">
    <p
      v-if="name"
      class="m-0 text-body-main font-medium text-n-slate-12 break-words text-pretty"
    >
      {{ name }}
    </p>
    <dl v-if="fields.length" class="flex flex-col gap-2 m-0">
      <div v-for="field in fields" :key="field.key" :data-field="field.key">
        <dt class="text-label-small text-n-slate-10 text-pretty">
          {{ field.label }}
        </dt>
        <dd
          class="grid gap-x-6 gap-y-1 m-0"
          :class="{ 'sm:grid-cols-2': field.sides.length > 1 }"
        >
          <div
            v-for="(side, index) in field.sides"
            :key="index"
            class="min-w-0"
          >
            <span
              v-if="side.label"
              class="text-label-small"
              :class="index ? 'text-n-teal-11' : 'text-n-slate-10'"
            >
              {{ side.label }}
            </span>
            <ul
              v-if="side.steps.length"
              class="flex flex-col gap-1 p-0 m-0 list-none"
            >
              <li
                v-for="step in side.steps"
                :key="step.id"
                :class="{ 'ps-4': step.isInBranch }"
                class="text-body-main text-n-slate-12 break-words text-pretty"
                data-test="step"
              >
                {{ step.text }}
              </li>
            </ul>
            <p
              v-else
              class="m-0 text-body-main whitespace-pre-wrap break-words text-pretty"
              :class="
                field.sides.length > 1 && !index
                  ? 'text-n-slate-11'
                  : 'text-n-slate-12'
              "
            >
              {{ side.text }}
            </p>
          </div>
        </dd>
      </div>
    </dl>
  </div>
</template>
