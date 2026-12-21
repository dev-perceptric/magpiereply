<script setup>
import { inject } from 'vue';
import { useI18n } from 'vue-i18n';

const { t } = useI18n();
// 'idle', 'saving', 'saved' or 'error', set by the Train pages as they save.
const { saveState } = inject('aiAgent', {});

const STATES = {
  saving: {
    key: 'SAVING',
    icon: 'i-lucide-loader-circle animate-spin',
    tone: 'text-n-slate-10',
  },
  saved: {
    key: 'SAVED',
    icon: 'i-lucide-check',
    tone: 'text-n-teal-11',
  },
  error: {
    key: 'SAVE_FAILED',
    icon: 'i-lucide-circle-alert',
    tone: 'text-n-ruby-11',
  },
};
</script>

<template>
  <span
    v-if="saveState && STATES[saveState]"
    :key="saveState"
    role="status"
    class="flex items-center gap-1 text-label-small animate-fade-in text-pretty"
    :class="STATES[saveState].tone"
  >
    <span
      :class="STATES[saveState].icon"
      class="size-3.5 shrink-0"
      aria-hidden="true"
    />
    {{ t(`AI_AGENT.HEADER.${STATES[saveState].key}`) }}
  </span>
</template>
