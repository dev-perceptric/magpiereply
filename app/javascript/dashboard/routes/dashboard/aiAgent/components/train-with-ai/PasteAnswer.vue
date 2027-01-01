<script setup>
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import aiAgentAPI from 'dashboard/api/aiAgent';
import { useAlert } from 'dashboard/composables';
import Button from 'dashboard/components-next/button/Button.vue';
import TextArea from 'dashboard/components-next/textarea/TextArea.vue';
import { readAiAnswer } from '../../helpers/aiAppAnswer';

// Turns an answer from ChatGPT into suggestions on the review page.
const { t } = useI18n();
const router = useRouter();

const MAX_ANSWER = 200_000;
const text = ref('');
const error = ref('');
const isSending = ref(false);

const send = async () => {
  if (isSending.value || !text.value.trim()) return;
  const answer = readAiAnswer(
    text.value,
    t('AI_AGENT.TRAIN_WITH_AI.PASTE.NOTE')
  );
  error.value = answer ? '' : t('AI_AGENT.TRAIN_WITH_AI.PASTE.UNREADABLE');
  if (!answer) return;
  isSending.value = true;
  try {
    const { data } = await aiAgentAPI.pasteChangeSet(answer);
    if (data.dropped) {
      useAlert(
        t(
          'AI_AGENT.TRAIN_WITH_AI.PASTE.LEFT_OUT',
          { count: data.dropped },
          data.dropped
        )
      );
    }
    router.push({ name: 'ai_agent_review', params: { setId: data.set.id } });
  } catch (caught) {
    error.value = caught?.response?.data?.error || t('AI_AGENT.DRAFTING.ERROR');
  } finally {
    isSending.value = false;
  }
};
</script>

<template>
  <form class="flex flex-col items-start gap-3" @submit.prevent="send">
    <TextArea
      id="ai-app-answer"
      v-model="text"
      class="w-full"
      :label="t('AI_AGENT.TRAIN_WITH_AI.PASTE.LABEL')"
      :max-length="MAX_ANSWER"
    />
    <p
      v-if="error"
      role="alert"
      class="m-0 text-body-main text-n-ruby-11 text-pretty"
    >
      {{ error }}
    </p>
    <Button
      type="submit"
      color="teal"
      icon="i-lucide-list-checks"
      :label="t('AI_AGENT.TRAIN_WITH_AI.PASTE.ACTION')"
      :disabled="!text.trim()"
      :is-loading="isSending"
    />
  </form>
</template>
