<script setup>
import { computed, inject, nextTick, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import Button from 'dashboard/components-next/button/Button.vue';
import { hostOf } from '../../helpers/websiteAddress';
import ChatBubble from '../wizard/ChatBubble.vue';
import ChatPicture from '../wizard/ChatPicture.vue';
import WizardPage from '../wizard/WizardPage.vue';
import WizardError from './WizardError.vue';

const emit = defineEmits(['next', 'goTo']);
const { t } = useI18n();
const { inbox, agentName, turns, isReading } = inject('setupWizard');

const QUESTIONS = ['OFFER', 'PRICE', 'PERSON'];
// The preview takes at most this many messages, so a long chat sends its latest part.
const MAX_MESSAGES = 20;

const message = ref('');
const isAsking = ref(false);
const error = ref('');
const lastLine = ref(null);
const name = computed(() => agentName.value || 'Magpie');

const messages = () => {
  const recent = turns.value
    .filter(turn => turn.content)
    .map(({ role, content }) => ({ role, content }))
    .slice(-MAX_MESSAGES);
  return recent.slice(recent.findIndex(turn => turn.role === 'customer'));
};

const showLatest = async () => {
  await nextTick();
  lastLine.value?.scrollIntoView?.({ block: 'nearest' });
};

const ask = async question => {
  const content = question.trim();
  if (!content || isAsking.value) return;
  turns.value = [...turns.value, { role: 'customer', content }];
  message.value = '';
  error.value = '';
  isAsking.value = true;
  showLatest();
  try {
    const { data } = await aiAgentAPI.preview({
      messages: messages(),
      customer: { verified: false },
      useDraft: true,
      contactId: null,
      channel: 'chat',
    });
    turns.value = [
      ...turns.value,
      {
        role: 'magpie',
        content: data.reply,
        sources: (data.sources ?? []).map(source => source.title),
        isHandoff: Boolean(data.handoff) || !data.reply,
      },
    ];
  } catch (caught) {
    error.value =
      caught?.response?.data?.error || t('AI_AGENT.SETUP_WIZARD.ERROR');
  } finally {
    isAsking.value = false;
    showLatest();
  }
};
</script>

<template>
  <WizardPage
    :title="t('AI_AGENT.SETUP_WIZARD.TRY.TITLE')"
    :help="t('AI_AGENT.SETUP_WIZARD.TRY.HELP')"
  >
    <div class="flex flex-col gap-2.5">
      <button
        v-for="question in QUESTIONS"
        :key="question"
        type="button"
        :disabled="isAsking"
        class="flex items-center w-full gap-3.5 px-3.5 py-3.5 text-base font-medium text-start rounded-xl outline outline-1 outline-n-weak bg-n-solid-1 text-n-slate-12 transition-colors duration-150 hover:outline-n-teal-9 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-n-teal-9 disabled:opacity-60"
        @click="ask(t(`AI_AGENT.SETUP_WIZARD.TRY.QUESTIONS.${question}`))"
      >
        <span
          class="i-lucide-message-circle size-5 shrink-0 text-n-slate-11"
          aria-hidden="true"
        />
        {{ t(`AI_AGENT.SETUP_WIZARD.TRY.QUESTIONS.${question}`) }}
      </button>
    </div>
    <p
      v-if="isReading"
      class="flex items-start gap-2 m-0 text-body-main text-n-slate-11 text-pretty"
    >
      <span
        class="i-lucide-loader-circle size-4 mt-0.5 shrink-0 motion-safe:animate-spin"
        aria-hidden="true"
      />
      {{ t('AI_AGENT.SETUP_WIZARD.TRY.STILL_READING') }}
    </p>
    <WizardError v-if="error" :message="error" />
    <template #actions>
      <Button
        color="teal"
        size="lg"
        :label="t('AI_AGENT.SETUP_WIZARD.TRY.LOOKS_GOOD')"
        @click="emit('next')"
      />
      <Button
        variant="link"
        color="slate"
        :label="t('AI_AGENT.SETUP_WIZARD.TRY.TEACH')"
        @click="emit('goTo', 'learn')"
      />
    </template>
    <template #stage>
      <ChatPicture :name="name" :site="hostOf(inbox?.website_url)">
        <ChatBubble v-if="!turns.length">
          {{ t('AI_AGENT.SETUP_WIZARD.PICTURE.GREETING') }}
        </ChatBubble>
        <template v-for="(turn, index) in turns" :key="index">
          <ChatBubble v-if="turn.content" :from="turn.role">
            {{ turn.content }}
          </ChatBubble>
          <p
            v-if="turn.isHandoff"
            class="flex items-start self-start gap-1.5 px-2.5 py-1.5 m-0 rounded-lg text-label-small bg-n-amber-3 text-n-amber-11 text-pretty"
          >
            <span
              class="i-lucide-user-round size-3.5 mt-0.5 shrink-0"
              aria-hidden="true"
            />
            {{ t('AI_AGENT.SETUP_WIZARD.TRY.HANDOFF') }}
          </p>
          <p
            v-for="title in turn.sources"
            :key="title"
            class="self-start max-w-full px-2.5 py-1.5 m-0 truncate rounded-lg text-label-small bg-n-teal-3 text-n-teal-11"
          >
            {{ t('AI_AGENT.SETUP_WIZARD.TRY.FROM', { title }) }}
          </p>
        </template>
        <p
          v-if="isAsking"
          class="flex items-center gap-1.5 m-0 text-label-small text-n-slate-11"
        >
          <span
            class="i-lucide-loader-circle size-3.5 motion-safe:animate-spin"
            aria-hidden="true"
          />
          {{ t('AI_AGENT.SETUP_WIZARD.TRY.THINKING') }}
        </p>
        <span ref="lastLine" />
        <template #footer>
          <form
            class="flex gap-2 p-3 border-t border-n-weak"
            @submit.prevent="ask(message)"
          >
            <input
              v-model="message"
              name="question"
              maxlength="4000"
              autocomplete="off"
              :aria-label="t('AI_AGENT.SETUP_WIZARD.TRY.MESSAGE')"
              :placeholder="t('AI_AGENT.SETUP_WIZARD.TRY.MESSAGE')"
              class="flex-1 h-10 min-w-0 px-3 !mb-0 rounded-md reset-base bg-n-solid-1 outline outline-1 outline-n-weak text-body-main text-n-slate-12 focus:outline-n-teal-9"
            />
            <Button
              type="submit"
              color="teal"
              icon="i-lucide-send-horizontal"
              :aria-label="t('AI_AGENT.SETUP_WIZARD.TRY.SEND')"
              :disabled="!message.trim() || isAsking"
            />
          </form>
        </template>
      </ChatPicture>
    </template>
  </WizardPage>
</template>
