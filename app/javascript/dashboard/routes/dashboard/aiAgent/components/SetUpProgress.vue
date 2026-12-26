<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import Spinner from 'dashboard/components-next/spinner/Spinner.vue';

// How far the setup is. Finding answers and setting up the agent run side by side.
const props = defineProps({
  stage: { type: String, required: true },
  isSearching: { type: Boolean, default: false },
});
const { t } = useI18n();

const steps = computed(() => {
  const isLearning = props.stage === 'learning';
  const later = isLearning ? 'current' : 'next';
  return [
    { key: 'READING', state: isLearning ? 'done' : 'current' },
    {
      key: 'ANSWERS',
      state: isLearning && !props.isSearching ? 'done' : later,
    },
    { key: 'AGENT', state: later },
  ];
});
</script>

<template>
  <ol role="status" class="flex flex-col gap-3 p-0 m-0 list-none">
    <li
      v-for="step in steps"
      :key="step.key"
      :aria-current="step.state === 'current' ? 'step' : undefined"
      class="flex items-center gap-2 text-body-main text-pretty"
      :class="step.state === 'next' ? 'text-n-slate-10' : 'text-n-slate-12'"
    >
      <Spinner v-if="step.state === 'current'" :size="16" />
      <span
        v-else
        class="size-4 shrink-0"
        :class="
          step.state === 'done'
            ? 'i-lucide-circle-check text-n-teal-10 animate-pop-in'
            : 'i-lucide-circle text-n-slate-8'
        "
        aria-hidden="true"
      />
      {{ t(`AI_AGENT.SET_UP.STAGES.${step.key}`) }}
    </li>
  </ol>
</template>
