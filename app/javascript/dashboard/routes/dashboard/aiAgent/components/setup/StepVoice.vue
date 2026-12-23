<script setup>
import { computed, inject, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from 'dashboard/components-next/button/Button.vue';
import Input from 'dashboard/components-next/input/Input.vue';
import Spinner from 'dashboard/components-next/spinner/Spinner.vue';
import { useTrainSection } from '../../composables/useTrainSection';
import { MAX_AGENT_NAME } from '../../constants/limits';
import { LENGTHS, TONES } from '../../constants/setupWizard';
import { hostOf } from '../../helpers/websiteAddress';
import ChatBubble from '../wizard/ChatBubble.vue';
import ChatPicture from '../wizard/ChatPicture.vue';
import WizardPage from '../wizard/WizardPage.vue';
import WizardError from './WizardError.vue';

const emit = defineEmits(['next']);
const { t } = useI18n();
const { inbox, agentName } = inject('setupWizard');
const { draft, loading, saving, error, save } = useTrainSection('basics');

// The answers on screen. They're saved together on Continue, so trying tones out doesn't save each one.
const basics = ref(null);
watch(draft, value => {
  basics.value ??= value && { ...value };
});

const fields = computed(() => [
  {
    key: 'tone',
    label: t('AI_AGENT.SETUP_WIZARD.VOICE.TONE'),
    options: TONES.map(value => ({
      value,
      label: t(`AI_AGENT.GUIDANCE.BASICS.TONES.${value.toUpperCase()}`),
    })),
  },
  {
    key: 'length',
    label: t('AI_AGENT.SETUP_WIZARD.VOICE.LENGTH'),
    options: LENGTHS.map(value => ({
      value,
      label: t(`AI_AGENT.GUIDANCE.BASICS.LENGTHS.${value.toUpperCase()}`),
    })),
  },
]);

const example = computed(() => {
  const tone = basics.value.tone.toUpperCase();
  const length = basics.value.length.toUpperCase();
  const copy = 'AI_AGENT.SETUP_WIZARD.VOICE';
  // Neutral has no greeting or goodbye, so its strings are empty.
  return [
    t(`${copy}.HELLO.${tone}`),
    t(`${copy}.ANSWER.${length}`),
    t(`${copy}.BYE.${tone}`),
  ].join('');
});

const canSave = computed(() => Boolean(basics.value?.name.trim()));
const next = async () => {
  if (!canSave.value || saving.value) return;
  const value = { ...basics.value, name: basics.value.name.trim() };
  if (!(await save(value))) return;
  agentName.value = value.name;
  emit('next');
};
</script>

<template>
  <WizardPage
    :title="t('AI_AGENT.SETUP_WIZARD.VOICE.TITLE')"
    :help="t('AI_AGENT.SETUP_WIZARD.VOICE.HELP')"
  >
    <Spinner v-if="loading" />
    <template v-else-if="basics">
      <Input
        v-model="basics.name"
        name="agent-name"
        autocomplete="off"
        :label="t('AI_AGENT.SETUP_WIZARD.VOICE.NAME')"
        :maxlength="MAX_AGENT_NAME"
        custom-input-class="!h-12 !text-base"
        @enter="next"
      />
      <div v-for="field in fields" :key="field.key" class="flex flex-col gap-2">
        <span :id="`setup-${field.key}`" class="text-heading-3 text-n-slate-12">
          {{ field.label }}
        </span>
        <div
          role="group"
          :aria-labelledby="`setup-${field.key}`"
          class="flex overflow-hidden rounded-lg outline outline-1 outline-n-weak"
        >
          <button
            v-for="option in field.options"
            :key="option.value"
            type="button"
            :aria-pressed="basics[field.key] === option.value"
            class="flex-1 min-w-0 text-base h-11 border-e border-n-weak last:border-e-0 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-n-teal-9"
            :class="
              basics[field.key] === option.value
                ? 'bg-n-teal-3 text-n-teal-11 font-medium'
                : 'bg-n-solid-1 text-n-slate-11 hover:bg-n-alpha-2'
            "
            @click="basics[field.key] = option.value"
          >
            {{ option.label }}
          </button>
        </div>
      </div>
    </template>
    <WizardError v-if="error" :message="error" />
    <template #actions>
      <Button
        color="teal"
        size="lg"
        :label="t('AI_AGENT.SETUP_WIZARD.CONTINUE')"
        :disabled="!canSave"
        :is-loading="saving"
        @click="next"
      />
    </template>
    <template v-if="basics" #stage>
      <ChatPicture
        :name="basics.name.trim() || t('AI_AGENT.SETUP_WIZARD.VOICE.NAME')"
        :site="hostOf(inbox?.website_url)"
      >
        <ChatBubble from="customer">
          {{ t('AI_AGENT.SETUP_WIZARD.VOICE.QUESTION') }}
        </ChatBubble>
        <ChatBubble :key="example">{{ example }}</ChatBubble>
      </ChatPicture>
      <p class="m-0 text-center text-body-main text-n-slate-11">
        {{ t('AI_AGENT.SETUP_WIZARD.VOICE.EXAMPLE') }}
      </p>
    </template>
  </WizardPage>
</template>
