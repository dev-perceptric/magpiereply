<script setup>
import { computed, nextTick, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import Button from 'dashboard/components-next/button/Button.vue';
import ContactPicker from './ContactPicker.vue';

defineProps({
  // Off inside a side panel that shows the same title in its own header.
  showTitle: { type: Boolean, default: true },
  // On when the panel sits beside the page and can be put away.
  closable: { type: Boolean, default: false },
});

const emit = defineEmits(['close']);

const { t } = useI18n();

// The chat so far: customer messages and Magpie's answers, with what Magpie did for each answer.
const turns = ref([]);
const message = ref('');
const chatAs = ref('customer');
const email = ref('');
const useDraft = ref(true);
// The contact Magpie is tried out as; empty means an anonymous visitor.
const contact = ref(null);
const isSending = ref(false);
const error = ref('');
const thread = ref(null);

const canSend = computed(() => message.value.trim() && !isSending.value);

const customer = () =>
  chatAs.value === 'customer' && email.value.trim()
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
      contactId: contact.value?.id ?? null,
    });
    turns.value = [
      ...turns.value,
      {
        role: 'magpie',
        content: data.reply,
        steps: data.steps,
        sources: data.sources,
        handoff: data.handoff,
        attributes: data.attributes ?? {},
        rule: data.rule ?? null,
      },
    ];
  } catch (failure) {
    error.value = failure?.response?.data?.error || t('AI_AGENT.TRY.ERROR');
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
</script>

<template>
  <section
    class="flex flex-col h-full min-h-0 bg-n-solid-1"
    :aria-label="t('AI_AGENT.TRY.TITLE')"
  >
    <header
      class="flex items-center gap-2 px-4 border-b border-n-weak"
      :class="showTitle ? 'justify-between h-14' : 'justify-end py-2'"
    >
      <h2 v-if="showTitle" class="flex-1 text-heading-3 text-n-slate-12">
        {{ t('AI_AGENT.TRY.TITLE') }}
      </h2>
      <Button
        :label="t('AI_AGENT.TRY.START_OVER')"
        size="sm"
        variant="ghost"
        color="slate"
        :disabled="!turns.length && !error"
        @click="startOver"
      />
      <Button
        v-if="closable"
        icon="i-lucide-x"
        size="sm"
        variant="ghost"
        color="slate"
        :aria-label="t('AI_AGENT.TRY.CLOSE')"
        @click="emit('close')"
      />
    </header>

    <div class="flex flex-col gap-3 px-4 py-3 border-b border-n-weak">
      <div class="flex flex-col gap-1">
        <span class="text-label-small text-n-slate-11">
          {{ t('AI_AGENT.TRY.TESTING_AS') }}
        </span>
        <ContactPicker
          :model-value="contact"
          @update:model-value="changeContact"
        />
      </div>
      <fieldset class="flex flex-col gap-2">
        <legend class="mb-1 text-label-small text-n-slate-11">
          {{ t('AI_AGENT.TRY.CHAT_AS') }}
        </legend>
        <label class="flex items-center gap-2 text-body-main text-n-slate-12">
          <input
            v-model="chatAs"
            type="radio"
            name="chat-as"
            value="customer"
            class="accent-n-brand"
          />
          {{ t('AI_AGENT.TRY.SIGNED_IN') }}
        </label>
        <input
          v-if="chatAs === 'customer'"
          v-model="email"
          name="email"
          type="email"
          :aria-label="t('AI_AGENT.TRY.EMAIL')"
          :placeholder="t('AI_AGENT.TRY.EMAIL')"
          class="ms-6 h-8 px-2.5 rounded-md bg-n-solid-1 outline outline-1 outline-n-weak text-body-main text-n-slate-12 focus:outline-n-brand"
        />
        <label class="flex items-center gap-2 text-body-main text-n-slate-12">
          <input
            v-model="chatAs"
            type="radio"
            name="chat-as"
            value="visitor"
            class="accent-n-brand"
          />
          {{ t('AI_AGENT.TRY.VISITOR') }}
        </label>
      </fieldset>
      <label class="flex items-center gap-2 text-body-main text-n-slate-12">
        <input
          v-model="useDraft"
          type="checkbox"
          name="use-draft"
          class="accent-n-brand"
        />
        {{ t('AI_AGENT.TRY.USE_DRAFT') }}
      </label>
    </div>

    <div
      ref="thread"
      class="flex flex-col flex-1 min-h-48 gap-3 px-4 py-4 overflow-y-auto"
      aria-live="polite"
    >
      <p
        v-if="!turns.length && !error"
        class="m-auto max-w-60 text-center text-body-main text-n-slate-10"
      >
        {{ t('AI_AGENT.TRY.EMPTY') }}
      </p>
      <template v-for="(turn, index) in turns" :key="index">
        <p
          v-if="turn.role === 'customer'"
          class="self-end max-w-[85%] px-3 py-2 rounded-lg bg-n-brand text-white text-body-main whitespace-pre-line"
        >
          {{ turn.content }}
        </p>
        <div v-else class="flex flex-col gap-2 max-w-[92%]">
          <div
            v-if="turn.steps.length"
            class="flex flex-col gap-1 px-3 py-2 rounded-lg bg-n-alpha-1"
          >
            <span class="text-label-small text-n-slate-11">{{
              t('AI_AGENT.TRY.STEPS')
            }}</span>
            <ul class="reset-base list-none flex flex-col gap-1">
              <li
                v-for="step in turn.steps"
                :key="step.label"
                data-step
                class="flex items-start gap-2 text-body-main text-n-slate-12"
              >
                <span
                  class="i-lucide-check size-4 mt-0.5 shrink-0 text-n-teal-11"
                  aria-hidden="true"
                />
                {{ step.label }}
              </li>
            </ul>
          </div>
          <p
            v-if="turn.content"
            class="px-3 py-2 rounded-lg bg-n-alpha-2 text-body-main text-n-slate-12 whitespace-pre-line"
          >
            {{ turn.content }}
          </p>
          <p v-if="turn.handoff" class="text-label-small text-n-amber-11">
            {{ t('AI_AGENT.TRY.HANDOFF') }}
          </p>
          <ul
            v-if="Object.keys(turn.attributes).length"
            class="reset-base list-none flex flex-wrap gap-1.5"
          >
            <li
              v-for="(value, name) in turn.attributes"
              :key="name"
              data-attribute
              class="px-2 py-0.5 rounded-full bg-n-alpha-2 text-label-small text-n-slate-11"
            >
              {{ name }}: {{ value }}
            </li>
          </ul>
          <p
            v-if="turn.rule"
            data-rule
            class="text-label-small text-n-slate-11"
          >
            {{
              t('AI_AGENT.TRY.RULE', {
                name: turn.rule.name,
                because: turn.rule.because,
              })
            }}
          </p>
          <div
            v-if="turn.sources.length"
            class="flex flex-wrap items-center gap-1.5"
          >
            <span class="text-label-small text-n-slate-10">{{
              t('AI_AGENT.TRY.SOURCES')
            }}</span>
            <span
              v-for="source in turn.sources"
              :key="source.title"
              class="px-2 py-0.5 rounded-full bg-n-alpha-2 text-label-small text-n-slate-11"
            >
              {{ source.title }}
            </span>
          </div>
        </div>
      </template>
      <p v-if="isSending" class="text-label-small text-n-slate-10">
        {{ t('AI_AGENT.TRY.THINKING') }}
      </p>
      <p
        v-if="error"
        role="alert"
        class="px-3 py-2 rounded-lg bg-n-ruby-2 text-body-main text-n-ruby-11"
      >
        {{ error }}
      </p>
    </div>

    <form class="flex gap-2 p-3 border-t border-n-weak" @submit.prevent="send">
      <input
        v-model="message"
        name="message"
        :aria-label="t('AI_AGENT.TRY.MESSAGE')"
        :placeholder="t('AI_AGENT.TRY.MESSAGE')"
        maxlength="4000"
        autocomplete="off"
        class="flex-1 min-w-0 h-9 px-3 rounded-md bg-n-solid-1 outline outline-1 outline-n-weak text-body-main text-n-slate-12 focus:outline-n-brand"
      />
      <Button
        type="submit"
        icon="i-lucide-send-horizontal"
        :aria-label="t('AI_AGENT.TRY.SEND')"
        :disabled="!canSend"
      />
    </form>
  </section>
</template>
