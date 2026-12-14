<script setup>
import { useI18n } from 'vue-i18n';

defineProps({
  // How many things on each page need a person: failed sources, unpublished changes, failing tests.
  badges: { type: Object, default: () => ({}) },
});

const { t } = useI18n();

const LINKS = [
  {
    name: 'ai_agent_overview',
    key: 'OVERVIEW',
    icon: 'i-lucide-layout-dashboard',
  },
  {
    name: 'ai_agent_knowledge',
    key: 'KNOWLEDGE',
    icon: 'i-lucide-book-open',
    badge: 'knowledge',
  },
  {
    name: 'ai_agent_behavior',
    key: 'BEHAVIOR',
    icon: 'i-lucide-sliders-horizontal',
    badge: 'behavior',
  },
  {
    name: 'ai_agent_tests',
    key: 'TESTS',
    icon: 'i-lucide-flask-conical',
    badge: 'tests',
  },
  { name: 'ai_agent_channels', key: 'CHANNELS', icon: 'i-lucide-radio-tower' },
  {
    name: 'ai_agent_performance',
    key: 'PERFORMANCE',
    icon: 'i-lucide-chart-no-axes-column',
  },
];

// Behavior's badge is news, not trouble, so it's blue; the others are red.
const BADGE_COLORS = {
  knowledge: 'bg-n-ruby-9 text-white',
  behavior: 'bg-n-brand text-white',
  tests: 'bg-n-ruby-9 text-white',
};
</script>

<template>
  <nav :aria-label="t('AI_AGENT.NAV.LABEL')">
    <ul class="reset-base list-none flex gap-1 overflow-x-auto lg:flex-col">
      <li v-for="link in LINKS" :key="link.name" class="shrink-0">
        <router-link
          :to="{ name: link.name }"
          class="flex items-center gap-2 px-2.5 h-8 rounded-md text-body-main text-n-slate-11 hover:bg-n-alpha-2 hover:text-n-slate-12 focus-visible:outline focus-visible:outline-2 focus-visible:outline-n-brand"
          exact-active-class="bg-n-alpha-2 !text-n-slate-12 font-medium"
        >
          <span :class="link.icon" class="size-4 shrink-0" aria-hidden="true" />
          <span class="flex-1 whitespace-nowrap">
            {{ t(`AI_AGENT.NAV.${link.key}`) }}
          </span>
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
  </nav>
</template>
