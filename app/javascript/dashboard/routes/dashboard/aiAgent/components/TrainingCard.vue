<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import voiceAgentsAPI from 'dashboard/api/voiceAgents';
import { useAlert } from 'dashboard/composables';
import Button from 'dashboard/components-next/button/Button.vue';
import TextArea from 'dashboard/components-next/textarea/TextArea.vue';
import { useVoiceAgents } from '../composables/useVoiceAgents';
import {
  MAX_ANSWER,
  MAX_SNIPPET_BODY,
  MAX_SNIPPET_TITLE,
} from '../constants/limits';

// AI training: a question no agent could answer, with the teammate's reply as its answer. Saving it here
// teaches the chosen agents, so the next customer who asks gets an answer. Someone who isn't an admin suggests the
// answer, and an admin approves it on the Answers page.
const props = defineProps({
  conversationId: { type: Number, required: true },
  // Goes up with each reply. The answer is picked up from it a moment later.
  replyCount: { type: Number, default: 0 },
  canPublish: { type: Boolean, default: false },
});

// The reply reaches the agent service by webhook, so it's asked for twice.
const ASK_AGAIN_MS = [1500, 4000];
const CHAT = 'chat';

const { t } = useI18n();
const { status, agents, load: loadVoice } = useVoiceAgents();

const gap = ref(null);
const question = ref('');
const answer = ref('');
const isEdited = ref(false);
const teaches = ref([CHAT]);
const isSaving = ref(false);
const maxAnswer = computed(() =>
  props.canPublish ? MAX_SNIPPET_BODY : MAX_ANSWER
);
let timers = [];

const targets = computed(() => [
  {
    value: CHAT,
    label: t('AI_AGENT.AGENTS.CHAT_NAME'),
    icon: 'i-lucide-message-square-text',
  },
  ...(status.value === 'ready' ? agents.value : []).map(({ id, name }) => ({
    value: id,
    label: name,
    icon: 'i-lucide-phone',
  })),
]);

const show = found => {
  const isNew = found?.id !== gap.value?.id;
  gap.value = found ?? null;
  if (isNew) {
    question.value = found?.question.slice(0, MAX_SNIPPET_TITLE) ?? '';
    teaches.value = [found?.voice_agent_id ?? CHAT];
    isEdited.value = false;
  }
  // A later reply fills in the answer, unless someone is already writing one.
  if (isNew || !isEdited.value) answer.value = found?.answer ?? '';
};

const load = async () => {
  const id = props.conversationId;
  try {
    const { data } = await aiAgentAPI.gaps(id);
    if (id !== props.conversationId) return;
    // A question from a call has no reply to learn from, so its answer is written here.
    show(
      data.gaps.find(
        item =>
          (item.answer || item.voice_agent_id) &&
          (props.canPublish || !item.suggested_by)
      )
    );
  } catch {
    // The inbox works the same without its AI training.
    show(null);
  }
};

const stopAsking = () => {
  timers.forEach(clearTimeout);
  timers = [];
};
watch(
  () => props.conversationId,
  () => {
    stopAsking();
    show(null);
    load();
    if (props.canPublish && status.value === null) loadVoice();
  },
  { immediate: true }
);
watch(
  () => props.replyCount,
  () => {
    stopAsking();
    timers = ASK_AGAIN_MS.map(ms => setTimeout(load, ms));
  }
);
onBeforeUnmount(stopAsking);

const toggle = value => {
  teaches.value = teaches.value.includes(value)
    ? teaches.value.filter(known => known !== value)
    : [...teaches.value, value];
};

const canSave = computed(
  () =>
    question.value.trim() &&
    question.value.length <= MAX_SNIPPET_TITLE &&
    answer.value.trim() &&
    answer.value.length <= maxAnswer.value &&
    teaches.value.length
);
const teach = async () => {
  const item = { title: question.value.trim(), body: answer.value.trim() };
  const voiceAgentIds = teaches.value.filter(value => value !== CHAT);
  const teachesChat = teaches.value.includes(CHAT);
  const gapId = gap.value.id;
  // The last of the two closes the question, so it stays open if the first one fails.
  if (voiceAgentIds.length) {
    await voiceAgentsAPI.teach({
      ...item,
      voiceAgentIds,
      gapId: teachesChat ? null : gapId,
    });
    // Tried again after a failure below, the phone agents don't get it twice.
    teaches.value = teachesChat ? [CHAT] : [];
  }
  if (teachesChat) await aiAgentAPI.addSnippet({ ...item, gapId });
};
const suggest = () =>
  aiAgentAPI.suggestAnswer(props.conversationId, gap.value.id, {
    question: question.value.trim(),
    answer: answer.value.trim(),
  });
const save = async () => {
  if (!canSave.value || isSaving.value) return;
  isSaving.value = true;
  try {
    await (props.canPublish ? teach() : suggest());
    show(null);
    useAlert(
      t(props.canPublish ? 'AI_AGENT.TRAINING.SAVED' : 'AI_AGENT.TRAINING.SENT')
    );
  } catch (failure) {
    useAlert(failure?.response?.data?.error || t('AI_AGENT.TRAIN.ERROR'));
  } finally {
    isSaving.value = false;
  }
};

const dismiss = async () => {
  const { id } = gap.value;
  show(null);
  try {
    await aiAgentAPI.dismissGap(props.conversationId, id);
  } catch {
    useAlert(t('AI_AGENT.TRAIN.ERROR'));
  }
};
</script>

<template>
  <section
    v-if="gap"
    :aria-label="t('AI_AGENT.TRAINING.TITLE')"
    class="flex flex-col gap-3 p-3 mx-2 mt-2 rounded-xl bg-n-solid-1 outline outline-1 outline-n-teal-6 animate-fade-in"
  >
    <header class="flex items-center gap-2">
      <span
        class="i-lucide-graduation-cap size-4 shrink-0 text-n-teal-10"
        aria-hidden="true"
      />
      <h3 class="m-0 text-body-main font-medium text-n-slate-12">
        {{ t('AI_AGENT.TRAINING.TITLE') }}
      </h3>
      <span
        v-tooltip.top="t('AI_AGENT.TRAINING.HINT')"
        role="img"
        tabindex="0"
        :aria-label="t('AI_AGENT.TRAINING.HINT')"
        class="i-lucide-info size-3.5 shrink-0 text-n-slate-9 cursor-help"
      />
      <Button
        icon="i-lucide-x"
        variant="ghost"
        color="slate"
        size="xs"
        class="ms-auto"
        :aria-label="t('AI_AGENT.TRAINING.DISMISS')"
        @click="dismiss"
      />
    </header>
    <input
      v-model="question"
      name="question"
      :aria-label="t('AI_AGENT.TRAINING.QUESTION')"
      class="reset-base w-full !m-0 !p-0 !border-0 !bg-transparent text-body-main font-medium text-n-slate-12 outline-none"
    />
    <TextArea
      v-model="answer"
      auto-height
      min-height="2.5rem"
      max-height="8rem"
      :max-length="maxAnswer"
      :aria-label="t('AI_AGENT.TRAINING.ANSWER')"
      :placeholder="t('AI_AGENT.TRAINING.ANSWER')"
      @update:model-value="isEdited = true"
    />
    <footer class="flex flex-wrap items-center gap-2">
      <template v-if="canPublish && targets.length > 1">
        <button
          v-for="target in targets"
          :key="target.value"
          type="button"
          :aria-pressed="teaches.includes(target.value)"
          class="flex items-center gap-1.5 h-7 px-2.5 rounded-full text-label-small outline outline-1 -outline-offset-1 transition-colors focus-visible:outline-2 focus-visible:outline-n-teal-9"
          :class="
            teaches.includes(target.value)
              ? 'bg-n-teal-3 text-n-teal-11 outline-n-teal-6'
              : 'text-n-slate-11 outline-n-weak hover:bg-n-alpha-1'
          "
          @click="toggle(target.value)"
        >
          <span
            :class="
              teaches.includes(target.value) ? 'i-lucide-check' : target.icon
            "
            class="size-3.5"
            aria-hidden="true"
          />
          {{ target.label }}
        </button>
      </template>
      <Button
        :label="
          t(canPublish ? 'AI_AGENT.TRAINING.SAVE' : 'AI_AGENT.TRAINING.SUGGEST')
        "
        color="teal"
        size="sm"
        class="ms-auto"
        :disabled="!canSave"
        :is-loading="isSaving"
        @click="save"
      />
    </footer>
  </section>
</template>
