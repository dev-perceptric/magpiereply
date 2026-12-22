<script setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import aiAgentAPI from 'dashboard/api/aiAgent';
import { frontendURL, conversationUrl } from 'dashboard/helper/URLHelper';
import Spinner from 'dashboard/components-next/spinner/Spinner.vue';
import AgentPageHeader from '../components/AgentPageHeader.vue';
import TurnCard from '../components/TurnCard.vue';

const HTTP_NOT_FOUND = 404;

const { t } = useI18n();
const route = useRoute();

const turns = ref([]);
const truncated = ref(false);
const loading = ref(true);
const error = ref('');

const conversationId = computed(() => route.params.conversationId);

const inboxLink = computed(() =>
  frontendURL(
    conversationUrl({
      accountId: route.params.accountId,
      id: conversationId.value,
    })
  )
);

const load = async () => {
  loading.value = true;
  error.value = '';
  try {
    const { data } = await aiAgentAPI.session(conversationId.value);
    turns.value = data.turns || [];
    truncated.value = Boolean(data.truncated);
  } catch (failure) {
    // A conversation with no saved turns comes back as not found: show the empty note.
    if (failure?.response?.status === HTTP_NOT_FOUND) turns.value = [];
    else error.value = t('AI_AGENT.TURNS.ERROR');
  } finally {
    loading.value = false;
  }
};

// An address like #turn-12 points at one turn, from a draft's source or Ask AI.
const scrollToTurn = async () => {
  if (!route.hash) return;
  await nextTick();
  document.getElementById(route.hash.slice(1))?.scrollIntoView();
};
watch(() => route.hash, scrollToTurn);

onMounted(async () => {
  await load();
  await scrollToTurn();
});
</script>

<template>
  <div class="flex flex-col gap-6 max-w-4xl">
    <router-link
      :to="{ name: 'ai_agent_sessions' }"
      class="flex items-center gap-1 text-body-main text-n-slate-11 hover:text-n-slate-12 w-fit text-pretty"
    >
      <span class="i-lucide-chevron-left size-4" aria-hidden="true" />
      {{ t('AI_AGENT.SESSIONS.BACK') }}
    </router-link>
    <AgentPageHeader :title="t('AI_AGENT.TURNS.TITLE', { id: conversationId })">
      <template #actions>
        <a
          :href="inboxLink"
          class="flex items-center gap-1 text-body-main text-n-teal-11 hover:underline text-pretty"
          data-test="inbox-link"
        >
          <span class="i-lucide-external-link size-4" aria-hidden="true" />
          {{ t('AI_AGENT.TURNS.OPEN_IN_INBOX') }}
        </a>
      </template>
    </AgentPageHeader>
    <p
      v-if="error"
      role="alert"
      class="text-body-main text-n-ruby-11 text-pretty"
    >
      {{ error }}
    </p>
    <div v-else-if="loading" class="flex justify-center py-20">
      <Spinner />
    </div>
    <p
      v-else-if="!turns.length"
      class="text-body-main text-n-slate-11 text-pretty"
    >
      {{ t('AI_AGENT.TURNS.EMPTY') }}
    </p>
    <template v-else>
      <p
        v-if="truncated"
        class="flex items-center gap-2 m-0 text-body-main text-n-slate-11 text-pretty"
        data-test="truncated"
      >
        <span class="i-lucide-info size-4" aria-hidden="true" />
        {{ t('AI_AGENT.TURNS.TRUNCATED', { count: turns.length }) }}
      </p>
      <TurnCard v-for="turn in turns" :key="turn.id" :turn="turn" />
    </template>
  </div>
</template>
