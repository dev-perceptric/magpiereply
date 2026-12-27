<script setup>
import { useI18n } from 'vue-i18n';
import { useStore } from 'dashboard/composables/store';
import NextButton from 'dashboard/components-next/button/Button.vue';
import { useMessageContext } from './provider.js';

// A reply that couldn't be put into the customer's language stays here, unsent, until the teammate decides.
const { t } = useI18n();
const store = useStore();
const { id, conversationId } = useMessageContext();

const send = asWritten =>
  store.dispatch('resendUntranslatedReply', {
    conversationId: conversationId.value,
    messageId: id.value,
    asWritten,
  });
</script>

<template>
  <div
    role="alert"
    class="flex flex-wrap items-center justify-end gap-x-3 gap-y-1 pt-1"
  >
    <span class="text-xs text-n-amber-11 text-pretty">
      {{ t('CONVERSATION.UNTRANSLATED_REPLY.NOT_SENT') }}
    </span>
    <span class="flex items-center gap-1">
      <NextButton
        xs
        ghost
        slate
        :label="t('CONVERSATION.UNTRANSLATED_REPLY.TRY_AGAIN')"
        @click="send(false)"
      />
      <NextButton
        xs
        faded
        slate
        :label="t('CONVERSATION.UNTRANSLATED_REPLY.SEND_AS_WRITTEN')"
        @click="send(true)"
      />
    </span>
  </div>
</template>
