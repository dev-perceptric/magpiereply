<script setup>
import { computed, nextTick, onMounted, ref, useId } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import aiAgentAPI from 'dashboard/api/aiAgent';
import Button from 'dashboard/components-next/button/Button.vue';
import TabBar from 'dashboard/components-next/tabbar/TabBar.vue';
import ContactPicker from './ContactPicker.vue';
import PreviewTimeline from './PreviewTimeline.vue';
import MenuSelect from './MenuSelect.vue';

defineProps({
  // Off inside a side panel that shows the same title in its own header.
  showTitle: { type: Boolean, default: true },
  // On when the panel sits beside the page and can be put away.
  closable: { type: Boolean, default: false },
});

const emit = defineEmits(['close']);

const { t } = useI18n();
const router = useRouter();

// Both the docked panel and the sheet can be mounted at once, so the id can't be fixed.
const testingAsId = useId();

const TESTING_AS_ICONS = {
  visitor: 'i-lucide-user-round',
  customer: 'i-lucide-badge-check',
  contact: 'i-lucide-contact',
};

// The chat so far: customer messages and Magpie's answers, with what Magpie did for each answer.
const turns = ref([]);
const message = ref('');
const channel = ref('chat');
const testingAs = ref('visitor');
const email = ref('');
const useDraft = ref(true);
// The contact Magpie is tried out as; empty means an anonymous visitor.
const contact = ref(null);
const isSending = ref(false);
const error = ref('');
const thread = ref(null);
const CUSTOMER_TAB = 0;
const TIMELINE_TAB = 1;
const activeTab = ref(CUSTOMER_TAB);
// Until some content exists Magpie has nothing to answer from, so the empty chat says so.
const hasContent = ref(true);

const channels = computed(() => [
  {
    key: 'chat',
    icon: 'i-lucide-message-circle',
    label: t('AI_AGENT.PREVIEW.CHAT'),
  },
  {
    key: 'email',
    icon: 'i-lucide-mail',
    label: t('AI_AGENT.PREVIEW.EMAIL_CHANNEL'),
  },
]);
const testingAsOptions = computed(() => [
  { value: 'visitor', label: t('AI_AGENT.PREVIEW.AS_VISITOR') },
  { value: 'customer', label: t('AI_AGENT.PREVIEW.AS_CUSTOMER') },
  { value: 'contact', label: t('AI_AGENT.PREVIEW.AS_CONTACT') },
]);

const tabs = computed(() => [
  {
    label: t('AI_AGENT.PREVIEW.TAB_CUSTOMER'),
    icon: 'i-lucide-message-square',
  },
  { label: t('AI_AGENT.PREVIEW.TAB_TIMELINE'), icon: 'i-lucide-list-tree' },
]);

const latestMagpieTurn = computed(
  () => [...turns.value].reverse().find(turn => turn.role === 'magpie') ?? null
);

onMounted(async () => {
  try {
    const { data } = await aiAgentAPI.setup();
    hasContent.value = Boolean(data.steps?.content);
  } catch {
    hasContent.value = true;
  }
});

const canSend = computed(() => message.value.trim() && !isSending.value);

const customer = () =>
  testingAs.value === 'customer' && email.value.trim()
    ? { email: email.value.trim(), verified: true }
    : { verified: false };

// The preview API takes at most this many messages, so a long chat sends only its latest part.
const MAX_MESSAGES = 20;

const chatForPreview = () => {
  const recent = turns.value
    .filter(turn => turn.content.trim())
    .map(({ role, content }) => ({ role, content }))
    .slice(-MAX_MESSAGES);
  const firstCustomer = recent.findIndex(turn => turn.role === 'customer');
  return recent.slice(firstCustomer);
};

const scrollDown = async () => {
  await nextTick();
  thread.value?.scrollTo?.({ top: thread.value.scrollHeight });
};

const send = async () => {
  if (!canSend.value) return;
  turns.value = [
    ...turns.value,
    { role: 'customer', content: message.value.trim() },
  ];
  message.value = '';
  error.value = '';
  isSending.value = true;
  scrollDown();
  try {
    const { data } = await aiAgentAPI.preview({
      messages: chatForPreview(),
      customer: customer(),
      useDraft: useDraft.value,
      contactId:
        testingAs.value === 'contact' ? (contact.value?.id ?? null) : null,
      channel: channel.value,
    });
    turns.value = [
      ...turns.value,
      {
        role: 'magpie',
        content: data.reply,
        steps: data.steps ?? [],
        sources: data.sources ?? [],
        guidance: data.guidance ?? [],
        handoff: data.handoff,
        attributes: data.attributes ?? {},
        rule: data.rule ?? null,
        labels: data.labels ?? [],
        matched: data.matched ?? [],
        cost_usd: data.cost_usd,
      },
    ];
  } catch (failure) {
    error.value = failure?.response?.data?.error || t('AI_AGENT.PREVIEW.ERROR');
  } finally {
    isSending.value = false;
    scrollDown();
  }
};

const startOver = () => {
  turns.value = [];
  error.value = '';
  message.value = '';
};

const changeContact = picked => {
  contact.value = picked;
  startOver();
};

const changeChannel = key => {
  channel.value = key;
  startOver();
};

const changeTestingAs = () => {
  contact.value = null;
  startOver();
};

const addContent = () => router.push({ name: 'ai_agent_content' });
</script>

<template>
  <section
    class="flex flex-col h-full min-h-0 bg-n-solid-1"
    :aria-label="t('AI_AGENT.PREVIEW.TITLE')"
  >
    <header
      class="flex items-center gap-2 px-4 border-b border-n-weak"
      :class="showTitle ? 'justify-between h-14' : 'justify-end py-2'"
    >
      <h2
        v-if="showTitle"
        class="flex items-center flex-1 gap-2 text-heading-3 text-n-slate-12"
      >
        <span
          class="i-lucide-message-square-text size-4 text-n-slate-11"
          aria-hidden="true"
        />
        {{ t('AI_AGENT.PREVIEW.TITLE') }}
      </h2>
      <Button
        icon="i-lucide-rotate-ccw"
        size="sm"
        variant="ghost"
        color="slate"
        :aria-label="t('AI_AGENT.PREVIEW.START_OVER')"
        :title="t('AI_AGENT.PREVIEW.START_OVER')"
        :disabled="!turns.length && !error"
        @click="startOver"
      />
      <Button
        v-if="closable"
        icon="i-lucide-x"
        size="sm"
        variant="ghost"
        color="slate"
        :aria-label="t('AI_AGENT.PREVIEW.CLOSE')"
        @click="emit('close')"
      />
    </header>

    <div class="flex flex-col gap-3 px-4 py-3 border-b border-n-weak">
      <div
        class="flex overflow-hidden rounded-md outline outline-1 outline-n-weak"
        role="group"
        :aria-label="t('AI_AGENT.PREVIEW.CHANNEL')"
      >
        <button
          v-for="option in channels"
          :key="option.key"
          type="button"
          :aria-pressed="channel === option.key"
          class="flex items-center justify-center flex-1 gap-1.5 h-8 text-body-main border-e border-n-weak last:border-e-0 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-n-teal-9 text-pretty"
          :class="
            channel === option.key
              ? 'bg-n-teal-3 text-n-teal-11 font-medium'
              : 'bg-n-solid-1 text-n-slate-11 hover:bg-n-alpha-2'
          "
          @click="changeChannel(option.key)"
        >
          <span :class="option.icon" class="size-4" aria-hidden="true" />
          {{ option.label }}
        </button>
      </div>
      <div class="flex flex-col gap-2">
        <label class="flex items-center gap-2" :for="testingAsId">
          <span
            class="i-lucide-id-card size-4 shrink-0 text-n-slate-11"
            aria-hidden="true"
          />
          <span class="text-label-small text-n-slate-11 text-pretty">
            {{ t('AI_AGENT.PREVIEW.TESTING_AS') }}
          </span>
        </label>
        <div class="flex items-center gap-2">
          <span
            :class="TESTING_AS_ICONS[testingAs]"
            class="size-4 shrink-0 text-n-slate-11"
            aria-hidden="true"
          />
          <MenuSelect
            :id="testingAsId"
            v-model="testingAs"
            name="testing-as"
            block
            class="flex-1 min-w-0"
            :options="testingAsOptions"
            @change="changeTestingAs"
          />
        </div>
        <input
          v-if="testingAs === 'customer'"
          v-model="email"
          name="email"
          type="email"
          :aria-label="t('AI_AGENT.PREVIEW.EMAIL')"
          :placeholder="t('AI_AGENT.PREVIEW.EMAIL')"
          class="h-8 px-2.5 rounded-md bg-n-solid-1 outline outline-1 outline-n-weak text-body-main text-n-slate-12 focus:outline-n-teal-9 text-pretty"
        />
        <ContactPicker
          v-if="testingAs === 'contact'"
          :model-value="contact"
          @update:model-value="changeContact"
        />
      </div>
      <label
        class="flex items-center gap-2 text-body-main text-n-slate-12 text-pretty"
      >
        <input
          v-model="useDraft"
          type="checkbox"
          name="use-draft"
          class="accent-n-teal-9"
        />
        <span
          class="i-lucide-pencil-line size-4 shrink-0 text-n-slate-11"
          aria-hidden="true"
        />
        {{ t('AI_AGENT.PREVIEW.USE_DRAFT') }}
      </label>
      <TabBar
        color="teal"
        :tabs="tabs"
        :initial-active-tab="activeTab"
        @tab-changed="
          activeTab = tabs.findIndex(tab => tab.label === $event.label)
        "
      />
    </div>

    <div
      ref="thread"
      class="flex flex-col flex-1 min-h-48 gap-3 px-4 py-4 overflow-y-auto"
      aria-live="polite"
    >
      <PreviewTimeline
        v-if="activeTab === TIMELINE_TAB"
        :turn="latestMagpieTurn"
      />
      <template v-else>
        <div
          v-if="!turns.length && !error && !hasContent"
          class="flex flex-col items-center gap-3 px-6 m-auto max-w-80 text-center"
        >
          <span
            class="flex items-center justify-center rounded-full size-12 bg-n-alpha-2"
          >
            <span
              class="i-lucide-bot size-6 text-n-slate-11"
              aria-hidden="true"
            />
          </span>
          <h3 class="text-heading-2 text-n-slate-12">
            {{ t('AI_AGENT.PREVIEW.NO_CONTENT_TITLE') }}
          </h3>
          <p class="text-body-main text-n-slate-11 text-balance">
            {{ t('AI_AGENT.PREVIEW.NO_CONTENT_BODY') }}
          </p>
          <Button
            color="teal"
            :label="t('AI_AGENT.PREVIEW.ADD_CONTENT')"
            icon="i-lucide-plus"
            size="sm"
            @click="addContent"
          />
        </div>
        <div
          v-else-if="!turns.length && !error"
          class="flex flex-col items-center gap-3 px-6 m-auto max-w-80 text-center"
        >
          <span
            class="grid place-content-center size-12 rounded-full bg-n-teal-3 text-n-teal-11"
            aria-hidden="true"
          >
            <span class="i-lucide-message-square-text size-6" />
          </span>
          <h3 class="m-0 text-heading-3 text-n-slate-12 text-balance">
            {{ t('AI_AGENT.PREVIEW.EMPTY') }}
          </h3>
          <p class="m-0 text-body-main text-n-slate-11 text-balance">
            {{ t('AI_AGENT.PREVIEW.EMPTY_NOTE') }}
          </p>
        </div>
        <template v-for="(turn, index) in turns" :key="index">
          <p
            v-if="turn.role === 'customer'"
            class="self-end max-w-[85%] px-3 py-2 rounded-lg bg-n-teal-9 text-white text-body-main whitespace-pre-line text-pretty"
          >
            {{ turn.content }}
          </p>
          <p
            v-else-if="turn.content"
            class="max-w-[92%] px-3 py-2 rounded-lg bg-n-alpha-2 text-body-main text-n-slate-12 whitespace-pre-line text-pretty"
          >
            {{ turn.content }}
          </p>
          <div
            v-else
            data-test="silent-turn"
            class="flex flex-wrap items-center gap-x-3 gap-y-1 max-w-[92%] px-3 py-2 rounded-lg bg-n-amber-2 text-body-main text-n-amber-11 text-pretty"
          >
            <span class="flex items-center gap-2">
              <span class="i-lucide-user size-4 shrink-0" aria-hidden="true" />
              {{ t('AI_AGENT.PREVIEW.HANDOFF_IN_CHAT') }}
            </span>
            <button
              type="button"
              class="flex items-center gap-1 text-n-teal-11 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-n-teal-9"
              @click="activeTab = TIMELINE_TAB"
            >
              <span
                class="i-lucide-list-tree size-4 shrink-0"
                aria-hidden="true"
              />
              {{ t('AI_AGENT.PREVIEW.SEE_WHAT_MAGPIE_DID') }}
            </button>
          </div>
        </template>
        <p
          v-if="isSending"
          class="flex items-center gap-1.5 text-label-small text-n-slate-10 text-pretty"
        >
          <span
            class="i-lucide-loader-circle size-3.5 animate-spin"
            aria-hidden="true"
          />
          {{ t('AI_AGENT.PREVIEW.THINKING') }}
        </p>
        <p
          v-if="error"
          role="alert"
          class="flex items-start gap-2 px-3 py-2 rounded-lg bg-n-ruby-2 text-body-main text-n-ruby-11 text-pretty"
        >
          <span
            class="i-lucide-circle-alert size-4 mt-0.5 shrink-0"
            aria-hidden="true"
          />
          {{ error }}
        </p>
      </template>
    </div>

    <form class="flex gap-2 p-3 border-t border-n-weak" @submit.prevent="send">
      <input
        v-model="message"
        name="message"
        :aria-label="t('AI_AGENT.PREVIEW.MESSAGE')"
        :placeholder="t('AI_AGENT.PREVIEW.MESSAGE')"
        maxlength="4000"
        autocomplete="off"
        class="flex-1 min-w-0 h-9 px-3 rounded-md bg-n-solid-1 outline outline-1 outline-n-weak text-body-main text-n-slate-12 focus:outline-n-teal-9 text-pretty"
      />
      <Button
        color="teal"
        type="submit"
        icon="i-lucide-send-horizontal"
        :aria-label="t('AI_AGENT.PREVIEW.SEND')"
        :disabled="!canSend"
      />
    </form>
  </section>
</template>
