<script setup>
import { ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { COSTS, EFFORTS } from '../constants/agentSettings';
import { MAX_AGENT_STEPS, MIN_STEPS } from '../constants/limits';
import LevelMeter from './LevelMeter.vue';

const props = defineProps({
  agent: { type: Object, required: true },
  isSaving: { type: Boolean, default: false },
});
const emit = defineEmits(['change']);
const { t } = useI18n();

const costOf = effort => COSTS[`effort_${effort}`];
const effortText = (effort, part) =>
  t(`AI_AGENT.AGENT.BEHAVIOR.EFFORTS.${effort.toUpperCase()}.${part}`);

const steps = ref(props.agent.max_steps);
watch(
  () => props.agent.max_steps,
  value => {
    steps.value = value;
  }
);

const commitSteps = () => {
  const blank = steps.value === '' || steps.value == null;
  const parsed = Math.round(Number(steps.value));
  const next =
    !blank && Number.isFinite(parsed)
      ? Math.min(MAX_AGENT_STEPS, Math.max(MIN_STEPS, parsed))
      : props.agent.max_steps;
  steps.value = next;
  if (next !== props.agent.max_steps) emit('change', { max_steps: next });
};
</script>

<template>
  <div class="flex flex-col gap-4">
    <div class="flex flex-col gap-2">
      <span id="agent-effort" class="text-label text-n-slate-12">
        {{ t('AI_AGENT.AGENT.BEHAVIOR.EFFORT') }}
      </span>
      <div
        role="group"
        aria-labelledby="agent-effort"
        class="grid gap-2 sm:grid-cols-3"
      >
        <button
          v-for="(effort, index) in EFFORTS"
          :key="effort"
          type="button"
          :aria-pressed="agent.effort === effort"
          :disabled="isSaving"
          class="flex flex-col items-start gap-2 p-3 text-start rounded-lg outline outline-1 focus-visible:outline-2 focus-visible:outline-n-teal-9"
          :class="
            agent.effort === effort
              ? 'bg-n-teal-3 outline-n-teal-8'
              : 'bg-n-solid-1 outline-n-weak hover:bg-n-alpha-2'
          "
          @click="agent.effort !== effort && emit('change', { effort })"
        >
          <span class="flex items-center gap-2">
            <LevelMeter
              :level="index + 1"
              :label="
                t('AI_AGENT.AGENT.BEHAVIOR.EFFORT_LEVEL', {
                  level: effortText(effort, 'LABEL'),
                })
              "
            />
            <span
              class="text-body-main font-medium text-n-slate-12 text-pretty"
            >
              {{ effortText(effort, 'LABEL') }}
            </span>
          </span>
          <span class="text-body-main text-n-slate-11 text-pretty">
            {{ effortText(effort, 'HINT') }}
          </span>
          <span
            v-if="costOf(effort)"
            class="text-label-small text-n-slate-11 text-pretty"
          >
            {{
              t('AI_AGENT.AGENT.BEHAVIOR.COST', { cost: `$${costOf(effort)}` })
            }}
          </span>
        </button>
      </div>
    </div>
    <div class="flex flex-wrap items-center gap-3">
      <div class="flex flex-col flex-1 gap-0.5 min-w-48">
        <label
          for="agent-max-steps"
          class="text-body-main text-n-slate-12 text-pretty"
        >
          {{ t('AI_AGENT.AGENT.BEHAVIOR.MAX_STEPS') }}
        </label>
        <span class="text-body-main text-n-slate-11 text-pretty">
          {{ t('AI_AGENT.AGENT.BEHAVIOR.MAX_STEPS_HINT') }}
        </span>
      </div>
      <input
        id="agent-max-steps"
        v-model="steps"
        type="number"
        :min="MIN_STEPS"
        :max="MAX_AGENT_STEPS"
        :disabled="isSaving"
        class="w-20 h-8 px-2 mb-0 text-body-main text-n-slate-12 rounded-md bg-n-solid-1 outline outline-1 outline-n-weak border-0 focus-visible:outline-n-teal-9 text-pretty"
        @change="commitSteps"
        @blur="commitSteps"
      />
    </div>
  </div>
</template>
