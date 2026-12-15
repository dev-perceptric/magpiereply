<script setup>
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';

defineProps({
  // How many things on each page need a person: failed sources, failing tests.
  badges: { type: Object, default: () => ({}) },
  // Page keys of the Train pages with changes that aren't live, such as 'guidance'.
  unpublishedSections: { type: Array, default: () => [] },
});

const { t } = useI18n();
const route = useRoute();

const OVERVIEW = {
  name: 'ai_agent_overview',
  key: 'OVERVIEW',
  icon: 'i-lucide-layout-dashboard',
};

const GROUPS = [
  {
    key: 'TRAIN',
    links: [
      {
        name: 'ai_agent_content',
        key: 'CONTENT',
        icon: 'i-lucide-book-open',
        badge: 'content',
        section: 'content',
      },
      {
        name: 'ai_agent_data',
        key: 'DATA',
        icon: 'i-lucide-database',
        section: 'data',
      },
      {
        name: 'ai_agent_guidance',
        key: 'GUIDANCE',
        icon: 'i-lucide-compass',
        section: 'guidance',
      },
      {
        name: 'ai_agent_attributes',
        key: 'ATTRIBUTES',
        icon: 'i-lucide-tags',
        section: 'attributes',
      },
      {
        name: 'ai_agent_escalation',
        key: 'ESCALATION',
        icon: 'i-lucide-arrow-up-right',
        section: 'escalation',
      },
      {
        name: 'ai_agent_procedures',
        key: 'PROCEDURES',
        icon: 'i-lucide-list-checks',
        section: 'procedures',
        subpages: ['ai_agent_procedure'],
      },
    ],
  },
  {
    key: 'TEST',
    links: [
      {
        name: 'ai_agent_tests',
        key: 'TESTS',
        icon: 'i-lucide-flask-conical',
        badge: 'tests',
      },
    ],
  },
  {
    key: 'DEPLOY',
    links: [
      {
        name: 'ai_agent_channels',
        key: 'CHANNELS',
        icon: 'i-lucide-radio-tower',
      },
    ],
  },
  {
    key: 'ANALYZE',
    links: [
      {
        name: 'ai_agent_performance',
        key: 'PERFORMANCE',
        icon: 'i-lucide-chart-no-axes-column',
        subpages: ['ai_agent_traces'],
      },
    ],
  },
];

// Trouble is red. Not published is only news, so it's a blue dot.
const BADGE_COLORS = {
  content: 'bg-n-ruby-9 text-white',
  tests: 'bg-n-ruby-9 text-white',
};

const ACTIVE_CLASSES = 'bg-n-alpha-2 !text-n-slate-12 font-medium';

// A page reached from a link, such as one procedure, keeps that link marked as the current one.
const isOnSubpage = link => Boolean(link.subpages?.includes(route.name));

const LINK_CLASSES =
  'flex items-center gap-2 px-2.5 h-8 rounded-md text-body-main text-n-slate-11 hover:bg-n-alpha-2 hover:text-n-slate-12 focus-visible:outline focus-visible:outline-2 focus-visible:outline-n-brand';
</script>

<template>
  <nav
    :aria-label="t('AI_AGENT.NAV.LABEL')"
    class="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible"
  >
    <ul class="reset-base list-none flex">
      <li class="shrink-0">
        <router-link
          :to="{ name: OVERVIEW.name }"
          :class="LINK_CLASSES"
          :exact-active-class="ACTIVE_CLASSES"
        >
          <span
            :class="OVERVIEW.icon"
            class="size-4 shrink-0"
            aria-hidden="true"
          />
          <span class="flex-1 whitespace-nowrap">
            {{ t(`AI_AGENT.NAV.${OVERVIEW.key}`) }}
          </span>
        </router-link>
      </li>
    </ul>
    <div
      v-for="group in GROUPS"
      :key="group.key"
      class="flex gap-1 lg:flex-col"
    >
      <h3 class="hidden lg:block text-label-small text-n-slate-10 px-2.5 mt-4">
        {{ t(`AI_AGENT.NAV.GROUPS.${group.key}`) }}
      </h3>
      <ul class="reset-base list-none flex gap-1 lg:flex-col">
        <li v-for="link in group.links" :key="link.name" class="shrink-0">
          <router-link
            :to="{ name: link.name }"
            :class="[LINK_CLASSES, isOnSubpage(link) && ACTIVE_CLASSES]"
            :aria-current="isOnSubpage(link) ? 'page' : undefined"
            :aria-label="
              unpublishedSections.includes(link.section)
                ? `${t(`AI_AGENT.NAV.${link.key}`)}, ${t('AI_AGENT.NAV.BADGES.TRAIN')}`
                : undefined
            "
            :exact-active-class="ACTIVE_CLASSES"
          >
            <span
              :class="link.icon"
              class="size-4 shrink-0"
              aria-hidden="true"
            />
            <span class="flex-1 whitespace-nowrap">
              {{ t(`AI_AGENT.NAV.${link.key}`) }}
            </span>
            <span
              v-if="unpublishedSections.includes(link.section)"
              class="size-2 rounded-full bg-n-brand"
              aria-hidden="true"
            />
            <span
              v-if="link.badge && badges[link.badge] > 0"
              :class="BADGE_COLORS[link.badge]"
              :aria-label="
                t(
                  `AI_AGENT.NAV.BADGES.${link.key}`,
                  { count: badges[link.badge] },
                  badges[link.badge]
                )
              "
              class="min-w-5 h-5 px-1.5 rounded-full text-label-small flex items-center justify-center"
            >
              {{ badges[link.badge] }}
            </span>
          </router-link>
        </li>
      </ul>
    </div>
  </nav>
</template>
