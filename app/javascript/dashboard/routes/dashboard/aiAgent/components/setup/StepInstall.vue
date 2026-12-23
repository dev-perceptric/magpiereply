<script setup>
import { computed, inject, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useTimeoutPoll } from '@vueuse/core';
import aiAgentAPI from 'dashboard/api/aiAgent';
import Button from 'dashboard/components-next/button/Button.vue';
import { copyTextToClipboard } from 'shared/helpers/clipboard';
import { SEEN_POLL_MS, SITE_BUILDERS } from '../../constants/setupWizard';
import { hostOf } from '../../helpers/websiteAddress';
import BrowserPicture from '../wizard/BrowserPicture.vue';
import WizardChoice from '../wizard/WizardChoice.vue';
import WizardPage from '../wizard/WizardPage.vue';

const emit = defineEmits(['next']);
const { t } = useI18n();
const { inbox, builder, isSeen } = inject('setupWizard');

// Where the code goes on a page. It's passed in, so the copy itself holds no HTML.
const TAG = '</body>';
const COPY = 'AI_AGENT.SETUP_WIZARD.INSTALL';

const code = computed(() => (inbox.value?.web_widget_script ?? '').trim());
const steps = computed(() =>
  ['FIRST', 'SECOND', 'THIRD'].map(step =>
    t(`${COPY}.BUILDERS.${builder.value.toUpperCase()}.${step}`, { tag: TAG })
  )
);

const isCopied = ref(false);
const copy = async () => {
  await copyTextToClipboard(code.value);
  isCopied.value = true;
};

const emailLink = computed(() => {
  const subject = encodeURIComponent(t(`${COPY}.EMAIL_SUBJECT`));
  const body = encodeURIComponent(
    t(`${COPY}.EMAIL_BODY`, { tag: TAG, code: code.value })
  );
  return `mailto:?subject=${subject}&body=${body}`;
});

// Looks for the chat on the site until it turns up.
const { pause } = useTimeoutPoll(
  async () => {
    try {
      const { data } = await aiAgentAPI.setup();
      isSeen.value = (data.widget_seen ?? []).includes(inbox.value?.id);
    } catch {
      // One missed look is fine; the next one is seconds away.
    }
    if (isSeen.value) pause();
  },
  SEEN_POLL_MS,
  { immediate: true, immediateCallback: true }
);
</script>

<template>
  <WizardPage :title="t(`${COPY}.TITLE`)" :help="t(`${COPY}.HELP`)">
    <div
      role="radiogroup"
      :aria-label="t(`${COPY}.BUILDER`)"
      class="grid grid-cols-2 gap-2.5"
    >
      <WizardChoice
        v-for="option in SITE_BUILDERS"
        :key="option"
        :title="t(`${COPY}.BUILDERS.${option.toUpperCase()}.NAME`)"
        :chosen="builder === option"
        @choose="builder = option"
      />
    </div>
    <div class="flex items-start gap-3 p-3 rounded-lg bg-n-alpha-2">
      <pre
        tabindex="0"
        :aria-label="t(`${COPY}.CODE`)"
        class="flex-1 min-w-0 p-0 m-0 overflow-y-auto font-mono break-all whitespace-pre-wrap bg-transparent border-0 reset-base max-h-28 text-label-small text-n-slate-12"
        >{{ code }}</pre
      >
      <Button
        size="sm"
        variant="outline"
        color="slate"
        :icon="isCopied ? 'i-lucide-check' : 'i-lucide-copy'"
        :label="isCopied ? t(`${COPY}.COPIED`) : t(`${COPY}.COPY`)"
        class="shrink-0"
        @click="copy"
      />
    </div>
    <ol class="flex flex-col gap-2.5 p-0 m-0 list-none reset-base">
      <li
        v-for="(text, index) in steps"
        :key="text"
        class="flex items-start gap-2.5 text-base text-n-slate-12 text-pretty"
      >
        <span
          aria-hidden="true"
          class="grid rounded-full place-content-center size-6 shrink-0 text-label-small bg-n-teal-3 text-n-teal-11"
        >
          {{ index + 1 }}
        </span>
        {{ text }}
      </li>
    </ol>
    <p
      role="status"
      class="flex items-start gap-2.5 px-3.5 py-3 m-0 rounded-lg text-body-main text-pretty"
      :class="
        isSeen
          ? 'bg-n-teal-3 text-n-teal-11 font-medium'
          : 'bg-n-amber-3 text-n-amber-11'
      "
    >
      <span
        class="mt-0.5 size-4 shrink-0"
        :class="
          isSeen
            ? 'i-lucide-circle-check'
            : 'i-lucide-loader-circle motion-safe:animate-spin'
        "
        aria-hidden="true"
      />
      {{ isSeen ? t(`${COPY}.FOUND`) : t(`${COPY}.WAITING`) }}
    </p>
    <template #actions>
      <Button
        color="teal"
        size="lg"
        :label="t('AI_AGENT.SETUP_WIZARD.CONTINUE')"
        :disabled="!isSeen"
        @click="emit('next')"
      />
      <template v-if="!isSeen">
        <a
          :href="emailLink"
          class="font-medium text-body-main text-n-slate-11 hover:text-n-slate-12 hover:underline"
        >
          {{ t(`${COPY}.EMAIL`) }}
        </a>
        <Button
          variant="link"
          color="slate"
          :label="t('AI_AGENT.SETUP_WIZARD.SKIP')"
          @click="emit('next')"
        />
      </template>
    </template>
    <template #stage>
      <BrowserPicture
        :address="hostOf(inbox?.website_url)"
        :has-chat="isSeen"
      />
    </template>
  </WizardPage>
</template>
