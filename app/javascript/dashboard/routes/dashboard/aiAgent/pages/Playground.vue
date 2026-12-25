<script setup>
import { computed, inject, nextTick, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import Button from 'dashboard/components-next/button/Button.vue';
import Input from 'dashboard/components-next/input/Input.vue';
import AgentPageHeader from '../components/AgentPageHeader.vue';
import FieldLabel from '../components/FieldLabel.vue';
import MenuSelect from '../components/MenuSelect.vue';
import PreviewTimeline from '../components/PreviewTimeline.vue';
import SectionTitle from '../components/SectionTitle.vue';

// One question to two versions of the chat agent: the one customers get now, and the one with the changes
// that aren't published yet. Each side keeps its own conversation, so follow-ups stay in context.
const { t } = useI18n();
const { unpublished, openPublish } = inject('aiAgent');

const SIDES = [
  { key: 'LIVE', useDraft: false, dot: 'bg-n-teal-9' },
  { key: 'DRAFT', useDraft: true, dot: 'bg-n-amber-9' },
];
// The preview API's limit.
const MAX_MESSAGES = 20;

const channel = ref('chat');
const testingAs = ref('visitor');
const email = ref('');
const message = ref('');
const isSending = ref(false);
// [{ question, LIVE: { reply, … } | { error }, DRAFT: … }]
const rounds = ref([]);
const end = ref(null);

const channelOptions = computed(() => [
  {
    value: 'chat',
    label: t('AI_AGENT.PREVIEW.CHAT'),
    icon: 'i-lucide-message-circle',
  },
  {
    value: 'email',
    label: t('AI_AGENT.PREVIEW.EMAIL_CHANNEL'),
    icon: 'i-lucide-mail',
  },
]);
const testingAsOptions = computed(() => [
  {
    value: 'visitor',
    label: t('AI_AGENT.PREVIEW.AS_VISITOR'),
    icon: 'i-lucide-user-round',
  },
  {
    value: 'customer',
    label: t('AI_AGENT.PREVIEW.AS_CUSTOMER'),
    icon: 'i-lucide-badge-check',
  },
]);

const customer = () =>
  testingAs.value === 'customer' && email.value.trim()
    ? { email: email.value.trim(), verified: true }
    : { verified: false };

const chatOf = side => {
  const messages = rounds.value.flatMap(round => [
    { role: 'customer', content: round.question },
    ...(round[side]?.reply
      ? [{ role: 'magpie', content: round[side].reply }]
      : []),
  ]);
  const recent = messages.slice(-MAX_MESSAGES);
  return recent.slice(recent.findIndex(({ role }) => role === 'customer'));
};

const ask = async ({ key, useDraft }) => {
  try {
    const { data } = await aiAgentAPI.preview({
      messages: chatOf(key),
      customer: customer(),
      useDraft,
      channel: channel.value,
    });
    return data;
  } catch (failure) {
    return {
      error: failure?.response?.data?.error || t('AI_AGENT.PREVIEW.ERROR'),
    };
  }
};

const canSend = computed(() => message.value.trim() && !isSending.value);
const send = async () => {
  if (!canSend.value) return;
  rounds.value.push({ question: message.value.trim() });
  const round = rounds.value.at(-1);
  message.value = '';
  isSending.value = true;
  await nextTick();
  end.value?.scrollIntoView?.({ behavior: 'smooth', block: 'end' });
  await Promise.all(
    SIDES.map(async side => {
      round[side.key] = await ask(side);
    })
  );
  isSending.value = false;
  await nextTick();
  end.value?.scrollIntoView?.({ behavior: 'smooth', block: 'end' });
};
const startOver = () => {
  rounds.value = [];
};
</script>

<template>
  <div class="flex flex-col gap-6 max-w-5xl">
    <AgentPageHeader :title="t('AI_AGENT.NAV.PLAYGROUND')">
      <template #actions>
        <Button
          v-if="rounds.length"
          :label="t('AI_AGENT.PREVIEW.START_OVER')"
          icon="i-lucide-rotate-ccw"
          variant="ghost"
          color="slate"
          size="sm"
          :disabled="isSending"
          @click="startOver"
        />
        <Button
          v-if="unpublished.length"
          :label="t('AI_AGENT.PUBLISH.ACTION')"
          icon="i-lucide-rocket"
          color="teal"
          size="sm"
          @click="openPublish"
        />
      </template>
    </AgentPageHeader>

    <div class="flex flex-wrap items-end gap-4">
      <div>
        <FieldLabel
          for="playground-channel"
          icon="i-lucide-radio-tower"
          :label="t('AI_AGENT.PREVIEW.CHANNEL')"
        />
        <MenuSelect
          id="playground-channel"
          v-model="channel"
          name="channel"
          :options="channelOptions"
          @change="startOver"
        />
      </div>
      <div>
        <FieldLabel
          for="playground-as"
          icon="i-lucide-id-card"
          :label="t('AI_AGENT.PREVIEW.TESTING_AS')"
        />
        <MenuSelect
          id="playground-as"
          v-model="testingAs"
          name="testing-as"
          :options="testingAsOptions"
          @change="startOver"
        />
      </div>
      <Input
        v-if="testingAs === 'customer'"
        v-model="email"
        type="email"
        size="sm"
        class="flex-1 min-w-56 max-w-80"
        :aria-label="t('AI_AGENT.PREVIEW.EMAIL')"
        :placeholder="t('AI_AGENT.PREVIEW.EMAIL')"
      />
    </div>

    <div class="grid gap-4 md:grid-cols-2">
      <section
        v-for="side in SIDES"
        :key="side.key"
        class="flex flex-col gap-4 p-4 min-w-0 min-h-64 rounded-xl bg-n-alpha-1"
        :data-test="side.key"
        aria-live="polite"
      >
        <SectionTitle
          :icon="
            side.useDraft ? 'i-lucide-pencil-line' : 'i-lucide-radio-tower'
          "
          :title="t(`AI_AGENT.PLAYGROUND.${side.key}`)"
        >
          <span
            :class="side.dot"
            class="size-2 rounded-full"
            aria-hidden="true"
          />
        </SectionTitle>
        <p
          v-if="!rounds.length"
          class="m-auto text-body-main text-n-slate-10 text-balance"
        >
          {{ t('AI_AGENT.PLAYGROUND.EMPTY') }}
        </p>
        <div
          v-for="(round, index) in rounds"
          :key="index"
          class="flex flex-col gap-3"
        >
          <p
            class="self-end m-0 px-3 py-2 max-w-[85%] rounded-lg bg-n-teal-9 text-white text-body-main whitespace-pre-line text-pretty"
          >
            {{ round.question }}
          </p>
          <p
            v-if="!round[side.key]"
            class="flex items-center gap-1.5 m-0 text-label-small text-n-slate-10"
          >
            <span
              class="i-lucide-loader-circle size-3.5 animate-spin"
              aria-hidden="true"
            />
            {{ t('AI_AGENT.PREVIEW.THINKING') }}
          </p>
          <p
            v-else-if="round[side.key].error"
            role="alert"
            class="m-0 text-body-main text-n-ruby-11 text-pretty"
          >
            {{ round[side.key].error }}
          </p>
          <template v-else>
            <p
              v-if="round[side.key].reply"
              class="m-0 px-3 py-2 rounded-lg bg-n-solid-1 text-body-main text-n-slate-12 whitespace-pre-line text-pretty"
            >
              {{ round[side.key].reply }}
            </p>
            <PreviewTimeline :turn="round[side.key]" />
          </template>
        </div>
      </section>
    </div>

    <form class="flex gap-2" @submit.prevent="send">
      <Input
        v-model="message"
        class="flex-1"
        :aria-label="t('AI_AGENT.PREVIEW.MESSAGE')"
        :placeholder="t('AI_AGENT.PREVIEW.MESSAGE')"
      />
      <Button
        type="submit"
        color="teal"
        icon="i-lucide-send-horizontal"
        :aria-label="t('AI_AGENT.PREVIEW.SEND')"
        :disabled="!canSend"
      />
    </form>
    <span ref="end" aria-hidden="true" />
  </div>
</template>
