<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import ItemTable from './ItemTable.vue';
import SectionTitle from './SectionTitle.vue';
import { HANDOFF_REASONS } from '../constants/report';

// Why chats went to people, most common first, each with the page that fixes it.
const props = defineProps({
  // [{ reason, count, previous }]
  reasons: { type: Array, required: true },
  days: { type: String, required: true },
});

const { t } = useI18n();

const lead = computed(() => [
  {
    key: 'reason',
    label: t('AI_AGENT.PERFORMANCE.REASONS.COLUMNS.REASON'),
    icon: 'i-lucide-text',
  },
  {
    key: 'chats',
    label: t('AI_AGENT.PERFORMANCE.REASONS.COLUMNS.CHATS'),
    icon: 'i-lucide-messages-square',
    class: 'w-28',
  },
  {
    key: 'before',
    label: t('AI_AGENT.PERFORMANCE.REASONS.COLUMNS.BEFORE'),
    icon: 'i-lucide-history',
    class: 'w-28',
  },
]);
const trail = computed(() => [
  {
    key: 'fix',
    label: t('AI_AGENT.PERFORMANCE.REASONS.COLUMNS.FIX'),
    icon: 'i-lucide-wrench',
    class: 'w-52',
  },
]);

// Reasons nobody ran into this time only add noise.
const rows = computed(() =>
  props.reasons
    .filter(({ count }) => count > 0)
    .map(({ reason, count, previous }) => ({
      reason,
      count,
      previous,
      icon: HANDOFF_REASONS[reason].icon,
      label: t(`AI_AGENT.PERFORMANCE.REASONS.NAMES.${reason.toUpperCase()}`),
      fix: HANDOFF_REASONS[reason].fix,
      chats: {
        name: 'ai_agent_sessions',
        query: { reason, days: props.days },
      },
    }))
);
</script>

<template>
  <section class="flex flex-col gap-3">
    <SectionTitle
      icon="i-lucide-user-round-check"
      :title="t('AI_AGENT.PERFORMANCE.REASONS.TITLE')"
    />
    <p v-if="!rows.length" class="mb-0 text-body-main text-n-slate-10">
      {{ t('AI_AGENT.PERFORMANCE.REASONS.EMPTY') }}
    </p>
    <ItemTable v-else :lead="lead" :trail="trail">
      <tr
        v-for="row in rows"
        :key="row.reason"
        :data-reason="row.reason"
        class="hover:bg-n-alpha-1"
      >
        <td class="px-3 py-2.5">
          <span class="flex items-center gap-2 text-n-slate-12">
            <span
              class="size-4 shrink-0 text-n-slate-10"
              :class="row.icon"
              aria-hidden="true"
            />
            {{ row.label }}
          </span>
        </td>
        <td class="px-3 py-2.5 tabular-nums">
          <router-link
            :to="row.chats"
            class="font-medium text-n-teal-11 hover:underline"
          >
            {{ row.count }}
          </router-link>
        </td>
        <td class="px-3 py-2.5 tabular-nums text-n-slate-11">
          {{ row.previous }}
        </td>
        <td class="px-3 py-2.5">
          <router-link
            v-if="row.fix"
            :to="{ name: row.fix }"
            class="text-n-teal-11 hover:underline"
          >
            {{
              t(
                `AI_AGENT.PERFORMANCE.REASONS.FIXES.${row.reason.toUpperCase()}`
              )
            }}
          </router-link>
        </td>
      </tr>
    </ItemTable>
  </section>
</template>
