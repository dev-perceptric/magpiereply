<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import Button from 'dashboard/components-next/button/Button.vue';
import { readSetupProgress } from '../helpers/setupProgress';
import HairlineFigure from 'dashboard/components-next/hairline/HairlineFigure.vue';

// The way into the setup wizard, at the top of Get started.
const props = defineProps({
  isDone: { type: Boolean, default: false },
});

const { t } = useI18n();
const route = useRoute();
const router = useRouter();

const hasStarted = Boolean(readSetupProgress(route.params.accountId).step);
const label = computed(() => {
  if (hasStarted) return t('AI_AGENT.SETUP_WIZARD.CARD.RESUME');
  return props.isDone
    ? t('AI_AGENT.SETUP_WIZARD.CARD.AGAIN')
    : t('AI_AGENT.SETUP_WIZARD.CARD.START');
});
</script>

<template>
  <section
    data-test="setup-wizard"
    class="grid items-center overflow-hidden rounded-xl bg-n-teal-2 sm:grid-cols-2"
  >
    <div class="flex flex-col items-start gap-3 p-6 sm:py-8 sm:ps-8 sm:pe-0">
      <h2
        class="m-0 text-2xl font-semibold leading-tight tracking-tight text-n-slate-12 text-balance"
      >
        {{
          isDone
            ? t('AI_AGENT.SETUP_WIZARD.CARD.TITLE_DONE')
            : t('AI_AGENT.SETUP_WIZARD.CARD.TITLE')
        }}
      </h2>
      <p class="m-0 text-base text-n-slate-11 text-pretty">
        {{
          isDone
            ? t('AI_AGENT.SETUP_WIZARD.CARD.HELP_DONE')
            : t('AI_AGENT.SETUP_WIZARD.CARD.HELP')
        }}
      </p>
      <Button
        color="teal"
        class="mt-2"
        :variant="isDone ? 'outline' : 'solid'"
        :label="label"
        icon="i-lucide-arrow-right"
        trailing-icon
        @click="router.push({ name: 'ai_agent_setup' })"
      />
    </div>
    <HairlineFigure
      tone="teal"
      name="bubbles"
      class="mx-auto max-sm:max-w-64"
    />
  </section>
</template>
