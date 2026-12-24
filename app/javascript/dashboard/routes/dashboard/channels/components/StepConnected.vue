<script setup>
import { computed, inject, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { useTimeoutPoll } from '@vueuse/core';
import ConversationApi from 'dashboard/api/inbox/conversation';
import Button from 'dashboard/components-next/button/Button.vue';
import HairlineFigure from 'dashboard/components-next/hairline/HairlineFigure.vue';
import WizardPage from '../../aiAgent/components/wizard/WizardPage.vue';
import { hostOf } from '../../aiAgent/helpers/websiteAddress';
import { FIRST_MESSAGE_POLL_MS } from '../constants/channelWizard';

const { t } = useI18n();
const router = useRouter();
const { kind, inbox } = inject('setupWizard');

const isEmail = kind === 'email';
const name = computed(() =>
  isEmail ? inbox.value.email : hostOf(inbox.value.website_url)
);
const testLink = computed(() =>
  isEmail ? `mailto:${inbox.value.email}` : inbox.value.website_url
);

const conversationId = ref(null);
// Looks for the first message until it turns up.
const { pause } = useTimeoutPoll(
  async () => {
    try {
      const { data } = await ConversationApi.get({
        inboxId: inbox.value.id,
        status: 'all',
        assigneeType: 'all',
        page: 1,
      });
      conversationId.value = data.data.payload[0]?.id ?? null;
    } catch {
      // One missed look is fine; the next one is seconds away.
    }
    if (conversationId.value) pause();
  },
  FIRST_MESSAGE_POLL_MS,
  { immediate: true, immediateCallback: true }
);

const openMessage = () =>
  router.push({
    name: 'conversation_through_inbox',
    params: {
      inbox_id: inbox.value.id,
      conversation_id: conversationId.value,
    },
  });
</script>

<template>
  <WizardPage
    :title="t('CHANNELS_PAGE.WIZARD.DONE.TITLE', { name })"
    :help="
      isEmail
        ? t('CHANNELS_PAGE.WIZARD.DONE.EMAIL_HELP')
        : t('CHANNELS_PAGE.WIZARD.DONE.WEBSITE_HELP')
    "
  >
    <a
      v-if="!conversationId"
      :href="testLink"
      target="_blank"
      rel="noopener noreferrer"
      class="inline-flex items-center self-start gap-1.5 font-medium text-base text-n-teal-11 hover:underline"
    >
      {{
        isEmail
          ? t('CHANNELS_PAGE.WIZARD.DONE.SEND_TEST')
          : t('CHANNELS_PAGE.WIZARD.DONE.OPEN_SITE')
      }}
      <span class="i-lucide-external-link size-4" aria-hidden="true" />
    </a>
    <p
      role="status"
      class="flex items-start gap-2.5 px-3.5 py-3 m-0 rounded-lg text-body-main text-pretty"
      :class="
        conversationId
          ? 'bg-n-teal-3 text-n-teal-11 font-medium'
          : 'bg-n-amber-3 text-n-amber-11'
      "
    >
      <span
        class="mt-0.5 size-4 shrink-0"
        :class="
          conversationId
            ? 'i-lucide-circle-check'
            : 'i-lucide-loader-circle motion-safe:animate-spin'
        "
        aria-hidden="true"
      />
      {{
        conversationId
          ? t('CHANNELS_PAGE.WIZARD.DONE.ARRIVED')
          : t('CHANNELS_PAGE.WIZARD.DONE.WAITING')
      }}
    </p>
    <template #actions>
      <Button
        v-if="conversationId"
        color="teal"
        size="lg"
        :label="t('CHANNELS_PAGE.WIZARD.DONE.OPEN_MESSAGE')"
        @click="openMessage"
      />
      <Button
        :variant="conversationId ? 'link' : 'solid'"
        :color="conversationId ? 'slate' : 'teal'"
        size="lg"
        :label="t('CHANNELS_PAGE.WIZARD.DONE.FINISH')"
        @click="router.push({ name: 'channels_index' })"
      />
    </template>
    <template #stage>
      <HairlineFigure tone="teal" name="bell" />
    </template>
  </WizardPage>
</template>
