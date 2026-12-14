<script setup>
import { useI18n } from 'vue-i18n';

defineProps({
  inbox: { type: Object, required: true },
  mode: { type: String, required: true },
  error: { type: String, default: '' },
  isSaving: { type: Boolean, default: false },
});

const emit = defineEmits(['change']);
const { t } = useI18n();
const MODES = ['off', 'draft', 'auto'];
</script>

<template>
  <li class="flex flex-col gap-2 px-4 py-3">
    <div class="flex flex-wrap items-center gap-3">
      <div class="flex flex-col flex-1 min-w-40">
        <span class="text-body-main font-medium text-n-slate-12">{{
          inbox.name
        }}</span>
        <span class="text-label-small text-n-slate-10">
          {{ t(`AI_AGENT.CHANNELS.MODE_HINT.${mode.toUpperCase()}`) }}
        </span>
      </div>
      <div
        role="group"
        :aria-label="t('AI_AGENT.CHANNELS.MODE_LABEL', { inbox: inbox.name })"
        class="flex rounded-md outline outline-1 outline-n-weak overflow-hidden"
        :class="{ 'opacity-60': isSaving }"
      >
        <button
          v-for="option in MODES"
          :key="option"
          type="button"
          :aria-pressed="mode === option"
          :disabled="isSaving"
          class="w-20 h-8 text-body-main border-e border-n-weak last:border-e-0 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-n-brand"
          :class="
            mode === option
              ? 'bg-n-blue-3 text-n-blue-11 font-medium'
              : 'bg-n-solid-1 text-n-slate-11 hover:bg-n-alpha-2'
          "
          @click="mode !== option && emit('change', option)"
        >
          {{ t(`AI_AGENT.CHANNELS.MODES.${option.toUpperCase()}`) }}
        </button>
      </div>
    </div>
    <p v-if="error" role="alert" class="text-body-main text-n-ruby-11">
      {{ error }}
    </p>
  </li>
</template>
