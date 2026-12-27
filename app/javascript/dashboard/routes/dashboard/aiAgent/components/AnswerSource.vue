<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { conversationUrl, frontendURL } from 'dashboard/helper/URLHelper';
import { safeUrl } from '../helpers/safeUrl';

// Where an answer came from: a page, or a conversation a teammate replied in. Opens in a new tab.
const props = defineProps({
  // { title, url, conversation_id?, label? }
  source: { type: Object, required: true },
});
const { t } = useI18n();
const route = useRoute();

const conversationId = computed(() => props.source.conversation_id);
const label = computed(() => {
  if (!conversationId.value) return props.source.title;
  if (props.source.label) return props.source.label;
  // A suggestion carries the name of who wrote it.
  return props.source.title
    ? t('AI_AGENT.ANSWERS.SUGGESTED_BY', { name: props.source.title })
    : t('AI_AGENT.ANSWERS.TEAMMATE');
});
const href = computed(() =>
  conversationId.value
    ? frontendURL(
        conversationUrl({
          accountId: route.params.accountId,
          id: conversationId.value,
        })
      )
    : safeUrl(props.source.url)
);
</script>

<template>
  <span
    class="inline-flex items-center gap-1.5 min-w-0 text-label-small text-n-slate-11"
  >
    <span
      :class="
        conversationId ? 'i-lucide-message-square-text' : 'i-lucide-file-text'
      "
      class="size-3.5 shrink-0 text-n-slate-10"
      aria-hidden="true"
    />
    <a
      v-if="href"
      :href="href"
      target="_blank"
      rel="noopener noreferrer"
      class="min-w-0 truncate rounded text-n-teal-11 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-n-teal-9"
    >
      {{ label }}
    </a>
    <span v-else class="min-w-0 truncate">{{ label }}</span>
  </span>
</template>
