<script setup>
import { useI18n } from 'vue-i18n';
import { dynamicTime } from 'shared/helpers/timeHelper';
import { ORIGIN_ICONS } from '../constants/drafting';
import SectionBranch from './SectionBranch.vue';
import SectionTitle from './SectionTitle.vue';

// The sets of AI drafts still waiting for a person, newest first as the agent sends them.
defineProps({
  sets: { type: Array, required: true },
});
const { t } = useI18n();

const madeAt = set =>
  dynamicTime(Math.floor(new Date(set.created_at).getTime() / 1000));
</script>

<template>
  <section class="flex flex-col gap-2">
    <SectionTitle
      icon="i-lucide-list-checks"
      :title="t('AI_AGENT.GET_STARTED_PAGE.DRAFTS')"
    />
    <SectionBranch>
      <ul
        class="flex flex-col p-0 m-0 list-none divide-y divide-n-weak"
        data-test="drafts"
      >
        <li v-for="set in sets" :key="set.id">
          <router-link
            :to="{ name: 'ai_agent_review', params: { setId: set.id } }"
            class="flex items-center gap-3 px-2 py-3 text-body-main hover:bg-n-alpha-1 transition-colors duration-150"
          >
            <span
              :class="ORIGIN_ICONS[set.origin]"
              class="size-4 shrink-0 text-n-teal-10"
              aria-hidden="true"
            />
            <span class="flex flex-col flex-1 min-w-0">
              <span class="font-medium text-n-slate-12">
                {{ t(`AI_AGENT.REVIEW.ORIGINS.${set.origin.toUpperCase()}`) }}
              </span>
              <span v-if="set.request" class="truncate text-n-slate-11">
                {{ set.request }}
              </span>
            </span>
            <span class="shrink-0 text-label-small text-n-slate-11">
              {{
                t(
                  'AI_AGENT.GET_STARTED_PAGE.DRAFT_COUNT',
                  { count: set.counts.pending },
                  set.counts.pending
                )
              }}
            </span>
            <span class="shrink-0 text-label-small text-n-slate-10">
              {{ madeAt(set) }}
            </span>
          </router-link>
        </li>
      </ul>
    </SectionBranch>
  </section>
</template>
