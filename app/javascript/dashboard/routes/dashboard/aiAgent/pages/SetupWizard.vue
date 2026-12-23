<script setup>
import { computed, onMounted, provide, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import Button from 'dashboard/components-next/button/Button.vue';
import Spinner from 'dashboard/components-next/spinner/Spinner.vue';
import StepDone from '../components/setup/StepDone.vue';
import StepInstall from '../components/setup/StepInstall.vue';
import StepLearn from '../components/setup/StepLearn.vue';
import StepReplies from '../components/setup/StepReplies.vue';
import StepTry from '../components/setup/StepTry.vue';
import StepVoice from '../components/setup/StepVoice.vue';
import StepWebsite from '../components/setup/StepWebsite.vue';
import { useSetupWizard } from '../composables/useSetupWizard';
import { DONE_STEP, WIZARD_STEPS } from '../constants/setupWizard';
import {
  clearSetupProgress,
  saveSetupProgress,
} from '../helpers/setupProgress';

// The guided way to set Magpie up, one question at a time. It has the whole panel to itself, so it sits beside the
// AI Agent pages instead of inside them.
const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const accountId = Number(route.params.accountId);

const wizard = useSetupWizard(accountId);
const { isAvailable, inbox, load, canOpen, firstStep } = wizard;
provide('setupWizard', wizard);
// The name and tone save the way the Agent page saves them. There's no menu here to refresh or publish from.
provide('aiAgent', {
  reloadNeeds: () => {},
  published: ref(0),
  trainChanged: ref(0),
  onBeforePublish: () => () => {},
  saveState: ref('idle'),
});

const SCREENS = {
  website: StepWebsite,
  learn: StepLearn,
  voice: StepVoice,
  try: StepTry,
  install: StepInstall,
  replies: StepReplies,
  [DONE_STEP]: StepDone,
};

const isLoading = ref(true);
const hasFailed = ref(false);

const step = computed(() => route.params.step || '');
const number = computed(() => WIZARD_STEPS.indexOf(step.value) + 1);
const goTo = (name, how = 'push') =>
  router[how]({ name: 'ai_agent_setup', params: { step: name } });

const next = () => {
  const target = WIZARD_STEPS[number.value] ?? DONE_STEP;
  if (target === DONE_STEP) clearSetupProgress(accountId);
  else saveSetupProgress(accountId, { step: target, inboxId: inbox.value?.id });
  goTo(target);
};
const back = () => {
  const previous =
    step.value === DONE_STEP
      ? WIZARD_STEPS.at(-1)
      : WIZARD_STEPS[number.value - 2];
  if (previous) goTo(previous);
  else router.push({ name: 'ai_agent_get_started' });
};

// A link or a refresh can land on a step that isn't ready yet.
const settle = () => {
  if (isLoading.value || hasFailed.value || !isAvailable.value) return;
  if (route.name === 'ai_agent_setup' && !canOpen(step.value)) {
    goTo(firstStep(), 'replace');
  }
};
watch(step, settle);

const start = async () => {
  isLoading.value = true;
  hasFailed.value = false;
  try {
    await load();
  } catch {
    hasFailed.value = true;
  } finally {
    isLoading.value = false;
  }
  settle();
};
onMounted(start);
</script>

<template>
  <main class="flex-1 w-full h-full min-w-0 overflow-y-auto bg-n-surface-1">
    <div v-if="isLoading" class="flex justify-center py-20">
      <Spinner />
    </div>
    <div
      v-else-if="hasFailed"
      class="flex flex-col items-center gap-4 px-6 py-20"
    >
      <p
        role="alert"
        class="max-w-md m-0 text-base text-center text-n-slate-11 text-balance"
      >
        {{ t('AI_AGENT.SETUP_WIZARD.LOAD_ERROR') }}
      </p>
      <Button
        color="teal"
        :label="t('AI_AGENT.SETUP_WIZARD.TRY_AGAIN')"
        @click="start"
      />
    </div>
    <p
      v-else-if="!isAvailable"
      class="px-6 py-20 m-0 text-center text-body-main text-n-slate-11 text-balance"
    >
      {{ t('AI_AGENT.LAYOUT.UNAVAILABLE') }}
    </p>
    <component
      :is="SCREENS[step]"
      v-else-if="canOpen(step)"
      :key="step"
      :name="t('AI_AGENT.SETUP_WIZARD.NAME')"
      :step="number"
      :steps="number ? WIZARD_STEPS.length : 0"
      @next="next"
      @back="back"
      @go-to="goTo"
    />
  </main>
</template>
