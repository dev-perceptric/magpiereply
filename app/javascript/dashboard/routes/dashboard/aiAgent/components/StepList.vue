<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from 'dashboard/components-next/button/Button.vue';
import { MAX_BRANCH_STEPS, MAX_STEPS } from '../constants/limits';
import { blankStep } from '../constants/procedures';
import StepEditor from './StepEditor.vue';

const props = defineProps({
  steps: { type: Array, required: true },
  // 0 for the procedure's steps, 1 inside a branch of an If step.
  depth: { type: Number, default: 0 },
  // The checker's messages by step id.
  problems: { type: Object, default: () => ({}) },
  apps: { type: Array, default: () => [] },
  teams: { type: Array, default: () => [] },
});

const emit = defineEmits(['update:steps']);
const { t } = useI18n();

const max = computed(() => (props.depth === 0 ? MAX_STEPS : MAX_BRANCH_STEPS));

const replace = (index, step) =>
  emit(
    'update:steps',
    props.steps.map((existing, i) => (i === index ? step : existing))
  );
const remove = index =>
  emit(
    'update:steps',
    props.steps.filter((_, i) => i !== index)
  );
const move = (index, by) => {
  const next = [...props.steps];
  [next[index], next[index + by]] = [next[index + by], next[index]];
  emit('update:steps', next);
};
const add = () => emit('update:steps', [...props.steps, blankStep()]);

const BRANCHES = ['then', 'otherwise'];
const setBranch = (index, branch, steps) =>
  replace(index, { ...props.steps[index], [branch]: steps });
</script>

<template>
  <div class="flex flex-col gap-3">
    <ol class="reset-base list-none m-0 p-0 flex flex-col gap-3">
      <StepEditor
        v-for="(step, index) in steps"
        :key="step.id"
        :step="step"
        :number="index + 1"
        :depth="depth"
        :messages="problems[step.id] ?? []"
        :apps="apps"
        :teams="teams"
        :can-move-up="index > 0"
        :can-move-down="index < steps.length - 1"
        :can-remove="depth > 0 || steps.length > 1"
        @update:step="replace(index, $event)"
        @move="move(index, $event)"
        @remove="remove(index)"
      >
        <template v-if="step.kind === 'condition' && depth === 0" #branches>
          <div
            v-for="branch in BRANCHES"
            :key="branch"
            :data-test="branch"
            class="flex flex-col gap-2 ps-4 border-s-2 border-n-weak"
          >
            <h4 class="m-0 text-heading-3 text-n-slate-12">
              {{ t(`AI_AGENT.PROCEDURES.${branch.toUpperCase()}`) }}
            </h4>
            <StepList
              :steps="step[branch] ?? []"
              :depth="1"
              :problems="problems"
              :apps="apps"
              :teams="teams"
              @update:steps="setBranch(index, branch, $event)"
            />
          </div>
        </template>
      </StepEditor>
    </ol>
    <div>
      <Button
        color="teal"
        type="button"
        :label="t('AI_AGENT.PROCEDURES.ADD_STEP')"
        size="sm"
        variant="faded"
        :disabled="steps.length >= max"
        @click="add"
      />
    </div>
  </div>
</template>
