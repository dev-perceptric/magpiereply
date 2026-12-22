<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import aiAgentAPI from 'dashboard/api/aiAgent';
import { DRAFT_PAGES, ORIGIN_ICONS } from '../constants/drafting';
import AiRequestDialog from './AiRequestDialog.vue';

// Ask for any change to the agent in plain words, from the command bar or from a turn that went wrong.
const props = defineProps({
  request: { type: String, default: '' },
  // The turn to fix: { id, conversation_id, created_at }.
  turn: { type: Object, default: null },
});
const emit = defineEmits(['close']);
const { t, locale } = useI18n();
const route = useRoute();

const turnTime = computed(() =>
  new Intl.DateTimeFormat(locale.value, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(props.turn.created_at))
);
const turnLink = computed(() => ({
  name: 'ai_agent_session',
  params: {
    accountId: route.params.accountId,
    conversationId: props.turn.conversation_id,
  },
  hash: `#turn-${props.turn.id}`,
}));

const ask = request =>
  aiAgentAPI.askAi({
    request,
    page: DRAFT_PAGES[route.name] ?? null,
    turnId: props.turn?.id ?? null,
  });
</script>

<template>
  <AiRequestDialog
    :title="t('AI_AGENT.ASK_AI.TITLE')"
    :label="t('AI_AGENT.ASK_AI.REQUEST')"
    :submit-label="t('AI_AGENT.ASK_AI.ASK')"
    :submit-icon="ORIGIN_ICONS.ask"
    :waiting-text="t('AI_AGENT.REVIEW.WORKING')"
    :note="t('AI_AGENT.ASK_AI.NOTE')"
    :initial-text="request"
    is-text-required
    :send="ask"
    @close="emit('close')"
  >
    <template v-if="turn" #context>
      <router-link
        :to="turnLink"
        class="flex items-center self-start gap-1.5 px-2 py-1 rounded-md bg-n-alpha-2 text-label-small text-n-slate-12 hover:bg-n-alpha-3"
        data-test="turn-chip"
        @click="emit('close')"
      >
        <span
          class="i-lucide-message-square size-3.5 shrink-0 text-n-slate-11"
          aria-hidden="true"
        />
        {{ t('AI_AGENT.ASK_AI.TURN', { time: turnTime }) }}
      </router-link>
    </template>
  </AiRequestDialog>
</template>
