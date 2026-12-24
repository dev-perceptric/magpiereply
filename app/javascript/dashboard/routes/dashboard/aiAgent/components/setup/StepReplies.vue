<script setup>
import { computed, inject, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import Button from 'dashboard/components-next/button/Button.vue';
import HairlineFigure from 'dashboard/components-next/hairline/HairlineFigure.vue';
import ReplyFlow from '../wizard/ReplyFlow.vue';
import WizardChoice from '../wizard/WizardChoice.vue';
import WizardPage from '../wizard/WizardPage.vue';
import WizardError from './WizardError.vue';

defineProps({
  // Adds Off, for a channel the team answers without Magpie.
  canStayOff: { type: Boolean, default: false },
});
const emit = defineEmits(['next']);
const { t } = useI18n();
const { mode, turnOn, hasOtherChanges } = inject('setupWizard');

// An inbox already on Auto stays there; everyone else starts with Draft.
const chosen = ref(mode.value === 'auto' ? 'auto' : 'draft');
const auto = ref({ allowed: mode.value === 'auto', reason: '' });
const isLocked = computed(() => !auto.value.allowed && mode.value !== 'auto');
onMounted(async () => {
  try {
    const { data } = await aiAgentAPI.summary();
    auto.value = data.auto;
  } catch {
    // Without an answer Auto stays closed, and Draft works either way.
  }
});

// Where the gate drawing stands open.
const OPEN_GATE = [300, 190];
const gate = computed(() => (chosen.value === 'auto' ? OPEN_GATE : null));

const isSaving = ref(false);
const error = ref('');
const finish = async () => {
  isSaving.value = true;
  error.value = '';
  try {
    const { isPublished } = await turnOn(chosen.value);
    hasOtherChanges.value = !isPublished;
    emit('next');
  } catch (caught) {
    error.value =
      caught?.response?.data?.error || t('AI_AGENT.SETUP_WIZARD.ERROR');
  } finally {
    isSaving.value = false;
  }
};
</script>

<template>
  <WizardPage
    :title="t('AI_AGENT.SETUP_WIZARD.REPLIES.TITLE')"
    :help="t('AI_AGENT.SETUP_WIZARD.REPLIES.HELP')"
  >
    <div
      role="radiogroup"
      :aria-label="t('AI_AGENT.SETUP_WIZARD.REPLIES.LABEL')"
      class="flex flex-col gap-2.5"
    >
      <WizardChoice
        icon="i-lucide-pencil-line"
        :title="t('AI_AGENT.SETUP_WIZARD.REPLIES.DRAFT')"
        :tag="t('AI_AGENT.SETUP_WIZARD.REPLIES.DRAFT_TAG')"
        :help="t('AI_AGENT.SETUP_WIZARD.REPLIES.DRAFT_HELP')"
        :chosen="chosen === 'draft'"
        @choose="chosen = 'draft'"
      />
      <WizardChoice
        icon="i-lucide-zap"
        :title="t('AI_AGENT.SETUP_WIZARD.REPLIES.AUTO')"
        :help="t('AI_AGENT.SETUP_WIZARD.REPLIES.AUTO_HELP')"
        :chosen="chosen === 'auto'"
        :locked="isLocked"
        @choose="chosen = 'auto'"
      >
        <span
          v-if="isLocked && auto.reason"
          class="mt-1 text-body-main text-n-amber-11 text-pretty"
        >
          {{ auto.reason }}
        </span>
      </WizardChoice>
      <WizardChoice
        v-if="canStayOff"
        icon="i-lucide-power-off"
        :title="t('AI_AGENT.SETUP_WIZARD.REPLIES.OFF')"
        :help="t('AI_AGENT.SETUP_WIZARD.REPLIES.OFF_HELP')"
        :chosen="chosen === 'off'"
        @choose="chosen = 'off'"
      />
    </div>
    <WizardError v-if="error" :message="error" />
    <template #actions>
      <Button
        color="teal"
        size="lg"
        :label="
          chosen === 'off'
            ? t('AI_AGENT.SETUP_WIZARD.REPLIES.KEEP_OFF')
            : t('AI_AGENT.SETUP_WIZARD.REPLIES.TURN_ON')
        "
        :is-loading="isSaving"
        @click="finish"
      />
    </template>
    <template #stage>
      <HairlineFigure tone="teal" name="gate" :hold="gate" />
      <ReplyFlow v-if="chosen !== 'off'" :mode="chosen" />
    </template>
  </WizardPage>
</template>
