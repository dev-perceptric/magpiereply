<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import ItemTable from './ItemTable.vue';
import SectionTitle from './SectionTitle.vue';
import { RATING_ROWS } from '../constants/report';

// The share of 4 and 5 star ratings, by who finished the chat.
const props = defineProps({
  // { current, previous }, each { solved, helped, people } with { rated, good }.
  ratings: { type: Object, required: true },
  days: { type: String, required: true },
});

const { t } = useI18n();
const NONE = '–';
const share = ({ good, rated }) =>
  rated ? `${Math.round((good / rated) * 100)}%` : NONE;

const columns = computed(() => [
  {
    key: 'who',
    label: t('AI_AGENT.PERFORMANCE.RATINGS.COLUMNS.WHO'),
    icon: 'i-lucide-text',
  },
  {
    key: 'good',
    label: t('AI_AGENT.PERFORMANCE.RATINGS.COLUMNS.GOOD'),
    icon: 'i-lucide-star',
    hint: t('AI_AGENT.PERFORMANCE.RATINGS.GOOD_HINT'),
    class: 'w-36',
  },
  {
    key: 'rated',
    label: t('AI_AGENT.PERFORMANCE.RATINGS.COLUMNS.RATED'),
    icon: 'i-lucide-hash',
    class: 'w-28',
  },
  {
    key: 'before',
    label: t('AI_AGENT.PERFORMANCE.REASONS.COLUMNS.BEFORE'),
    icon: 'i-lucide-history',
    class: 'w-28',
  },
]);

const rows = computed(() =>
  RATING_ROWS.map(({ key, icon }) => ({
    key,
    icon,
    label: t(`AI_AGENT.PERFORMANCE.RATINGS.NAMES.${key.toUpperCase()}`),
    good: share(props.ratings.current[key]),
    rated: props.ratings.current[key].rated,
    before: share(props.ratings.previous[key]),
    to:
      key === 'people'
        ? { name: 'csat_reports' }
        : {
            name: 'ai_agent_sessions',
            query: { group: key, days: props.days },
          },
  }))
);
const hasRatings = computed(() => rows.value.some(row => row.rated > 0));
</script>

<template>
  <section class="flex flex-col gap-3">
    <SectionTitle
      icon="i-lucide-star"
      :title="t('AI_AGENT.PERFORMANCE.RATINGS.TITLE')"
    />
    <p v-if="!hasRatings" class="mb-0 text-body-main text-n-slate-10">
      {{ t('AI_AGENT.PERFORMANCE.RATINGS.EMPTY') }}
    </p>
    <ItemTable v-else :lead="columns">
      <tr
        v-for="row in rows"
        :key="row.key"
        :data-rating="row.key"
        class="hover:bg-n-alpha-1"
      >
        <td class="px-3 py-2.5">
          <router-link
            :to="row.to"
            class="flex items-center gap-2 text-n-slate-12 hover:underline"
          >
            <span
              class="size-4 shrink-0 text-n-slate-10"
              :class="row.icon"
              aria-hidden="true"
            />
            {{ row.label }}
          </router-link>
        </td>
        <td class="px-3 py-2.5 font-medium tabular-nums text-n-slate-12">
          {{ row.good }}
        </td>
        <td class="px-3 py-2.5 tabular-nums text-n-slate-11">
          {{ row.rated }}
        </td>
        <td class="px-3 py-2.5 tabular-nums text-n-slate-11">
          {{ row.before }}
        </td>
      </tr>
    </ItemTable>
  </section>
</template>
