<script setup>
import { computed, inject, nextTick, onBeforeUnmount, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import voiceAgentsAPI from 'dashboard/api/voiceAgents';
import Button from 'dashboard/components-next/button/Button.vue';
import { formatDuration } from 'shared/helpers/timeHelper';
import { closeMic, openMic, startCall } from '../../helpers/liveCall';

defineProps({
  closable: { type: Boolean, default: false },
});
const emit = defineEmits(['close']);

const { t } = useI18n();
const { agent, save } = inject('voiceAgent');

// 'idle', 'connecting' or 'live'.
const phase = ref('idle');
const turns = ref([]);
const seconds = ref(0);
const isAgentTalking = ref(false);
const error = ref('');
const thread = ref(null);

let call = null;
let timer = null;
let isGone = false;

const minutesLeft = computed(() => agent.value.test_minutes_left);

const addTurn = async turn => {
  const index = turns.value.findIndex(
    known => known.id === turn.id && known.who === turn.who
  );
  if (index < 0) turns.value.push(turn);
  else turns.value[index] = turn;
  await nextTick();
  thread.value?.scrollTo?.({ top: thread.value.scrollHeight });
};

const problemText = key => (key ? t(`AI_AGENT.VOICE.TEST.ERRORS.${key}`) : '');

const start = async () => {
  if (phase.value !== 'idle') return;
  phase.value = 'connecting';
  [turns.value, seconds.value, error.value] = [[], 0, ''];
  const { id } = agent.value;
  let io = null;
  try {
    io = await openMic();
    // The call uses the draft, so what was just typed has to be in it.
    if (!(await save())) throw new Error('NOT_SAVED');
    const { data } = await voiceAgentsAPI.startTest(id);
    if (isGone) {
      closeMic(io);
      voiceAgentsAPI.endTest(id, data.call_id, 0);
      return;
    }
    call = startCall(data, io, {
      onReady: () => {
        phase.value = 'live';
        timer = setInterval(() => {
          seconds.value += 1;
          if (seconds.value >= data.max_seconds) call?.stop();
        }, 1000);
      },
      onTurn: addTurn,
      onAgentTalking: isTalking => {
        isAgentTalking.value = isTalking;
      },
      onEnd: async problem => {
        clearInterval(timer);
        call = null;
        phase.value = 'idle';
        error.value = problemText(problem);
        const { data: usage } = await voiceAgentsAPI.endTest(
          id,
          data.call_id,
          seconds.value
        );
        if (agent.value?.id === id) {
          agent.value = { ...agent.value, ...usage };
        }
      },
    });
  } catch (failure) {
    if (io) closeMic(io);
    phase.value = 'idle';
    error.value =
      failure?.response?.data?.error ||
      problemText(failure?.isAxiosError ? 'NO_CONNECTION' : failure.message);
  }
};

const stop = () => call?.stop();
onBeforeUnmount(() => {
  isGone = true;
  stop();
});
</script>

<template>
  <section
    class="flex flex-col h-full min-h-0 bg-n-solid-1"
    :aria-label="t('AI_AGENT.HEADER.TEST_CALL')"
  >
    <header
      v-if="closable"
      class="flex items-center gap-2 px-4 h-14 border-b border-n-weak"
    >
      <h2
        class="flex items-center flex-1 gap-2 m-0 text-heading-3 text-n-slate-12"
      >
        <span
          class="i-lucide-phone size-4 text-n-slate-11"
          aria-hidden="true"
        />
        {{ t('AI_AGENT.HEADER.TEST_CALL') }}
      </h2>
      <Button
        icon="i-lucide-x"
        size="sm"
        variant="ghost"
        color="slate"
        :aria-label="t('GENERAL.CLOSE')"
        @click="emit('close')"
      />
    </header>
    <div
      class="flex flex-col items-center gap-4 px-4 py-6 border-b border-n-weak"
    >
      <span
        class="grid place-content-center size-20 rounded-full transition-all duration-300"
        :class="
          phase === 'live'
            ? 'bg-n-teal-9 text-white'
            : 'bg-n-teal-3 text-n-teal-11'
        "
        aria-hidden="true"
      >
        <span
          class="size-8"
          :class="
            isAgentTalking
              ? 'i-lucide-audio-lines animate-pulse'
              : 'i-lucide-phone'
          "
        />
      </span>
      <div class="flex flex-col items-center gap-0.5" role="status">
        <strong class="text-heading-3 text-n-slate-12">
          {{ agent.name }}
        </strong>
        <span class="text-label-small tabular-nums text-n-slate-11">
          <template v-if="phase === 'live'">
            {{ formatDuration(seconds) }}
          </template>
          <template v-else-if="phase === 'connecting'">
            {{ t('AI_AGENT.VOICE.TEST.CONNECTING') }}
          </template>
          <template v-else>
            {{
              t(
                'AI_AGENT.VOICE.TEST.LEFT',
                { count: minutesLeft },
                minutesLeft
              )
            }}
          </template>
        </span>
      </div>
      <Button
        v-if="phase === 'live'"
        :label="t('AI_AGENT.VOICE.TEST.STOP')"
        icon="i-lucide-phone-off"
        color="ruby"
        @click="stop"
      />
      <Button
        v-else
        :label="t('AI_AGENT.VOICE.TEST.START')"
        icon="i-lucide-phone"
        color="teal"
        :is-loading="phase === 'connecting'"
        :disabled="minutesLeft === 0"
        @click="start"
      />
      <p
        v-if="error"
        role="alert"
        class="m-0 text-center text-body-main text-n-ruby-11 text-balance"
      >
        {{ error }}
      </p>
    </div>
    <div
      ref="thread"
      class="flex flex-col flex-1 min-h-48 gap-2 px-4 py-4 overflow-y-auto"
      aria-live="polite"
    >
      <p
        v-for="turn in turns"
        :key="`${turn.who}-${turn.id}`"
        class="m-0 px-3 py-2 max-w-[90%] rounded-lg text-body-main text-pretty"
        :class="
          turn.who === 'caller'
            ? 'self-end bg-n-teal-9 text-white'
            : 'self-start bg-n-alpha-2 text-n-slate-12'
        "
      >
        {{ turn.text }}
      </p>
    </div>
  </section>
</template>
