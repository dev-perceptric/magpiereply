<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import Button from 'dashboard/components-next/button/Button.vue';

const props = defineProps({
  // In setup order: [{ key, done }].
  steps: { type: Array, default: () => [] },
});

const { t } = useI18n();
const router = useRouter();

const STEP_ICONS = {
  channel_on: 'i-lucide-power',
  content: 'i-lucide-book-open',
  tone: 'i-lucide-palette',
  preview: 'i-lucide-eye',
  widget: 'i-lucide-code-xml',
};

const doneCount = computed(() => props.steps.filter(step => step.done).length);
const nextStep = computed(() => props.steps.find(step => !step.done));
const goToGetStarted = () => router.push({ name: 'ai_agent_get_started' });
</script>

<template>
  <div
    v-if="nextStep"
    class="flex flex-col gap-2 p-3 rounded-xl outline outline-1 outline-n-blue-6 bg-n-solid-1"
  >
    <div class="flex items-center gap-2 text-body-main text-n-slate-12">
      <span
        class="i-lucide-list-checks size-4 shrink-0 text-n-slate-11"
        aria-hidden="true"
      />
      <span class="flex-1 font-medium">
        {{ t('AI_AGENT.SETUP_CARD.TITLE') }}
      </span>
      <span class="text-n-slate-11">{{ doneCount }}/{{ steps.length }}</span>
    </div>
    <p class="flex items-center gap-2 text-body-main text-n-slate-11">
      <span
        :class="STEP_ICONS[nextStep.key]"
        class="size-4 shrink-0"
        aria-hidden="true"
      />
      {{
        t('AI_AGENT.SETUP_CARD.NEXT', {
          step: t(`AI_AGENT.SETUP_CARD.STEPS.${nextStep.key.toUpperCase()}`),
        })
      }}
    </p>
    <Button
      :label="t('AI_AGENT.SETUP_CARD.CONTINUE')"
      icon="i-lucide-arrow-right"
      trailing-icon
      variant="outline"
      color="slate"
      size="sm"
      @click="goToGetStarted"
    />
  </div>
</template>
