<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { conversationUrl, frontendURL } from 'dashboard/helper/URLHelper';
import { SOURCE_ICONS } from '../constants/drafting';
import { safeUrl } from '../helpers/safeUrl';

// What an AI draft was made from. Links open in a new tab, so the review keeps its place.
const props = defineProps({
  sources: { type: Array, required: true },
});
const { t } = useI18n();
const route = useRoute();

const linkTo = source => {
  if (source.kind === 'conversation' && source.conversation_id) {
    return frontendURL(
      conversationUrl({
        accountId: route.params.accountId,
        id: source.conversation_id,
      })
    );
  }
  return safeUrl(source.url);
};

const rows = computed(() =>
  props.sources.map((source, index) => ({
    key: index,
    title: source.title,
    icon: SOURCE_ICONS[source.kind],
    href: linkTo(source),
    turn:
      source.kind === 'turn' && source.conversation_id
        ? {
            name: 'ai_agent_session',
            params: { conversationId: source.conversation_id },
            hash: `#turn-${source.turn_id}`,
          }
        : null,
  }))
);

const LINK_CLASSES = 'text-n-teal-11 hover:underline break-words min-w-0';
</script>

<template>
  <ul
    class="flex flex-wrap gap-x-4 gap-y-1 p-0 m-0 list-none"
    :aria-label="t('AI_AGENT.REVIEW.SOURCES')"
    data-test="sources"
  >
    <li
      v-for="row in rows"
      :key="row.key"
      class="flex items-center gap-1.5 min-w-0 text-label-small text-pretty"
    >
      <span
        :class="row.icon"
        class="size-3.5 shrink-0 text-n-slate-10"
        aria-hidden="true"
      />
      <router-link
        v-if="row.turn"
        :to="row.turn"
        target="_blank"
        :class="LINK_CLASSES"
      >
        {{ row.title }}
      </router-link>
      <a
        v-else-if="row.href"
        :href="row.href"
        target="_blank"
        rel="noopener noreferrer"
        :class="LINK_CLASSES"
      >
        {{ row.title }}
      </a>
      <span v-else class="text-n-slate-11">{{ row.title }}</span>
    </li>
  </ul>
</template>
