<script setup>
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import voiceAgentsAPI from 'dashboard/api/voiceAgents';
import { conversationUrl, frontendURL } from 'dashboard/helper/URLHelper';
import Label from 'dashboard/components-next/label/Label.vue';
import Spinner from 'dashboard/components-next/spinner/Spinner.vue';
import { formatDuration } from 'shared/helpers/timeHelper';
import AgentPageHeader from '../../components/AgentPageHeader.vue';
import SectionTitle from '../../components/SectionTitle.vue';
import { CALL_OUTCOMES } from '../../constants/voice';

const { t, locale } = useI18n();
const route = useRoute();
const call = ref(null);
const isLoading = ref(true);

onMounted(async () => {
  try {
    const { data } = await voiceAgentsAPI.call(route.params.callId);
    call.value = data.call;
  } catch {
    call.value = null;
  } finally {
    isLoading.value = false;
  }
});

const title = computed(
  () => call.value?.from || t('AI_AGENT.VOICE.CALLS.UNKNOWN_CALLER')
);
const inboxLink = computed(
  () =>
    call.value?.conversation_id &&
    frontendURL(
      conversationUrl({
        accountId: route.params.accountId,
        id: call.value.conversation_id,
      })
    )
);
const facts = computed(() => [
  {
    icon: 'i-lucide-calendar',
    text: new Date(call.value.started_at).toLocaleString(locale.value, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }),
  },
  { icon: 'i-lucide-timer', text: formatDuration(call.value.seconds) },
  { icon: 'i-lucide-badge-check', text: call.value.verified_email },
]);
</script>

<template>
  <div class="flex flex-col gap-8 max-w-3xl">
    <AgentPageHeader :title="title">
      <template v-if="inboxLink" #actions>
        <a
          :href="inboxLink"
          class="flex items-center gap-1 text-body-main text-n-teal-11 hover:underline"
        >
          <span class="i-lucide-external-link size-4" aria-hidden="true" />
          {{ t('AI_AGENT.TURNS.OPEN_IN_INBOX') }}
        </a>
      </template>
    </AgentPageHeader>
    <div v-if="isLoading" class="flex justify-center py-20"><Spinner /></div>
    <p v-else-if="!call" class="m-0 text-body-main text-n-slate-11">
      {{ t('AI_AGENT.VOICE.CALLS.MISSING') }}
    </p>
    <template v-else>
      <section class="flex flex-col gap-3">
        <div
          class="flex flex-wrap items-center gap-x-5 gap-y-2 text-body-main text-n-slate-11"
        >
          <Label
            v-if="call.outcome"
            :label="
              t(`AI_AGENT.VOICE.CALLS.OUTCOMES.${call.outcome.toUpperCase()}`)
            "
            :color="CALL_OUTCOMES[call.outcome].color"
            compact
          />
          <span
            v-for="fact in facts.filter(({ text }) => text)"
            :key="fact.icon"
            class="flex items-center gap-1.5 tabular-nums"
          >
            <span :class="fact.icon" class="size-4" aria-hidden="true" />
            {{ fact.text }}
          </span>
        </div>
        <audio
          v-if="call.recording_url"
          :src="call.recording_url"
          :aria-label="t('AI_AGENT.VOICE.CALLS.RECORDING')"
          controls
          preload="none"
          class="w-full"
        />
      </section>
      <section v-if="call.summary" class="flex flex-col gap-2">
        <SectionTitle
          icon="i-lucide-scroll-text"
          :title="t('AI_AGENT.VOICE.CALLS.SUMMARY')"
        />
        <p class="m-0 text-body-para text-n-slate-12 text-pretty">
          {{ call.summary }}
        </p>
      </section>
      <section v-if="call.message" class="flex flex-col gap-2">
        <SectionTitle
          icon="i-lucide-mail"
          :title="t('AI_AGENT.VOICE.CALLS.OUTCOMES.MESSAGE')"
        />
        <p class="m-0 text-body-para text-n-slate-12 text-pretty">
          {{ call.message.text }}
        </p>
      </section>
      <section v-if="call.transcript.length" class="flex flex-col gap-3">
        <SectionTitle
          icon="i-lucide-messages-square"
          :title="t('AI_AGENT.VOICE.CALLS.TRANSCRIPT')"
        />
        <div
          v-for="(line, index) in call.transcript"
          :key="index"
          class="px-3 py-2 max-w-[85%] rounded-lg text-body-main text-pretty"
          :class="
            line.who === 'caller'
              ? 'self-start bg-n-alpha-2 text-n-slate-12'
              : 'self-end bg-n-teal-3 text-n-slate-12'
          "
        >
          {{ line.text }}
        </div>
      </section>
    </template>
  </div>
</template>
