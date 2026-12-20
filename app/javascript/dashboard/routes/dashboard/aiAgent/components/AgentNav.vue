<script setup>
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { GROUP_ICONS } from '../constants/channelGroups';
import { useNavCollapse } from '../composables/useNavCollapse';

defineProps({
  // How many things on each page need a person: failed sources, failing tests.
  badges: { type: Object, default: () => ({}) },
  // Page keys of the Train pages with changes that aren't live, such as 'guidance'.
  unpublishedSections: { type: Array, default: () => [] },
  // 'live', 'draft' or 'off' for each channel type the account has, by group key.
  channelStatus: { type: Object, default: () => ({}) },
  // The channel types the account has inboxes for, such as 'chat' and 'email'.
  channelGroups: { type: Array, default: () => [] },
  // The sidebar as a narrow rail: icons only.
  collapsed: { type: Boolean, default: false },
});

const { t } = useI18n();
const route = useRoute();
const { isFolded, toggle } = useNavCollapse();

const GET_STARTED = {
  name: 'ai_agent_get_started',
  key: 'GET_STARTED',
  icon: 'i-lucide-circle-play',
};

const AGENT = {
  name: 'ai_agent_agent',
  key: 'AGENT',
  icon: 'i-lucide-bot',
  section: 'agent',
};

const GROUPS = [
  {
    key: 'TRAIN',
    icon: 'i-lucide-book-open',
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
        name: 'ai_agent_observations',
        key: 'OBSERVATIONS',
        icon: 'i-lucide-eye',
        section: 'observations',
      },
      {
        name: 'ai_agent_saved_replies',
        key: 'SAVED_REPLIES',
        icon: 'i-lucide-quote',
        section: 'saved_replies',
      },
      {
        name: 'ai_agent_glossary',
        key: 'GLOSSARY',
        icon: 'i-lucide-book-a',
        section: 'glossary',
      },
      {
        name: 'ai_agent_tools',
        key: 'TOOLS',
        icon: 'i-lucide-wrench',
        section: 'tools',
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
    icon: 'i-lucide-flask-conical',
    links: [
      {
        name: 'ai_agent_tests',
        key: 'TESTS',
        icon: 'i-lucide-flask-conical',
        badge: 'tests',
      },
    ],
  },
  { key: 'DEPLOY', icon: 'i-lucide-rocket' },
  {
    key: 'ANALYZE',
    icon: 'i-lucide-chart-no-axes-column',
    links: [
      {
        name: 'ai_agent_overview',
        key: 'OVERVIEW',
        icon: 'i-lucide-layout-dashboard',
      },
      {
        name: 'ai_agent_sessions',
        key: 'SESSIONS',
        icon: 'i-lucide-messages-square',
        subpages: ['ai_agent_session'],
      },
      {
        name: 'ai_agent_spend',
        key: 'SPEND',
        icon: 'i-lucide-wallet',
      },
      {
        name: 'ai_agent_performance',
        key: 'PERFORMANCE',
        icon: 'i-lucide-chart-line',
      },
    ],
  },
];

const STATUS_DOT_CLASSES = {
  live: 'bg-n-teal-9',
  draft: 'bg-n-amber-9',
  off: 'bg-n-slate-7',
};

// Trouble is red. Not published is only news, so it's a blue dot.
const BADGE_COLORS = {
  content: 'bg-n-ruby-9 text-white',
  tests: 'bg-n-ruby-9 text-white',
};

const ACTIVE_CLASSES = 'bg-n-alpha-2 !text-n-slate-12 font-medium';

// A page reached from a link, such as one procedure, keeps that link marked as the current one.
const isOnSubpage = link => Boolean(link.subpages?.includes(route.name));

const CHILD_ACTIVE_CLASSES =
  'bg-n-alpha-2 !text-n-slate-12 font-medium border-s-2 border-n-brand';

const LINK_CLASSES =
  'flex items-center gap-2 px-2.5 h-8 rounded-md text-body-main text-n-slate-11 hover:bg-n-alpha-2 hover:text-n-slate-12 focus-visible:outline focus-visible:outline-2 focus-visible:outline-n-brand';
</script>

<template>
  <nav :aria-label="t('AI_AGENT.NAV.LABEL')" class="flex flex-col gap-1">
    <router-link
      :to="{ name: GET_STARTED.name }"
      :class="LINK_CLASSES"
      :exact-active-class="ACTIVE_CLASSES"
    >
      <span
        :class="GET_STARTED.icon"
        class="size-4 shrink-0"
        aria-hidden="true"
      />
      <span
        class="flex-1 whitespace-nowrap"
        :class="{ 'lg:sr-only': collapsed }"
      >
        {{ t(`AI_AGENT.NAV.${GET_STARTED.key}`) }}
      </span>
    </router-link>
    <router-link
      :to="{ name: AGENT.name }"
      :class="LINK_CLASSES"
      :aria-label="
        unpublishedSections.includes(AGENT.section)
          ? `${t(`AI_AGENT.NAV.${AGENT.key}`)}, ${t('AI_AGENT.NAV.BADGES.TRAIN')}`
          : undefined
      "
      :exact-active-class="ACTIVE_CLASSES"
    >
      <span :class="AGENT.icon" class="size-4 shrink-0" aria-hidden="true" />
      <span
        class="flex-1 whitespace-nowrap"
        :class="{ 'lg:sr-only': collapsed }"
      >
        {{ t(`AI_AGENT.NAV.${AGENT.key}`) }}
      </span>
      <span
        v-if="unpublishedSections.includes(AGENT.section)"
        class="size-2 rounded-full bg-n-brand"
        aria-hidden="true"
      />
    </router-link>
    <div v-for="group in GROUPS" :key="group.key" class="flex flex-col gap-1">
      <button
        v-if="!collapsed"
        type="button"
        :aria-expanded="!isFolded(group.key)"
        class="flex items-center gap-2 px-2.5 h-8 mt-2 rounded-md text-label-small text-n-slate-10 hover:bg-n-alpha-2 hover:text-n-slate-12 focus-visible:outline focus-visible:outline-2 focus-visible:outline-n-brand"
        @click="toggle(group.key)"
      >
        <span :class="group.icon" class="size-4 shrink-0" aria-hidden="true" />
        <span class="flex-1 text-start">
          {{ t(`AI_AGENT.NAV.GROUPS.${group.key}`) }}
        </span>
        <span
          :class="
            isFolded(group.key)
              ? 'i-lucide-chevron-right'
              : 'i-lucide-chevron-down'
          "
          class="size-4 shrink-0"
          aria-hidden="true"
        />
      </button>
      <ul
        v-if="collapsed || !isFolded(group.key)"
        class="reset-base list-none flex flex-col gap-1"
        :class="{ 'ms-4 border-s border-n-weak': !collapsed }"
      >
        <template v-if="group.key === 'DEPLOY'">
          <li v-for="key in channelGroups" :key="key">
            <router-link
              :to="{ name: 'ai_agent_deploy', params: { channel: key } }"
              :class="LINK_CLASSES"
              :aria-label="`${t(`AI_AGENT.NAV.DEPLOY_GROUPS.${key.toUpperCase()}`)}, ${t(`AI_AGENT.NAV.CHANNEL_STATUS.${(channelStatus[key] || 'off').toUpperCase()}`)}`"
              :exact-active-class="CHILD_ACTIVE_CLASSES"
            >
              <span
                :class="GROUP_ICONS[key]"
                class="size-4 shrink-0"
                aria-hidden="true"
              />
              <span
                class="flex-1 whitespace-nowrap"
                :class="{ 'lg:sr-only': collapsed }"
              >
                {{ t(`AI_AGENT.NAV.DEPLOY_GROUPS.${key.toUpperCase()}`) }}
              </span>
              <span
                class="size-2 rounded-full"
                :class="STATUS_DOT_CLASSES[channelStatus[key] || 'off']"
                aria-hidden="true"
              />
            </router-link>
          </li>
          <li v-if="channelGroups.length === 0">
            <router-link
              :to="{ name: 'settings_inbox_list' }"
              :class="LINK_CLASSES"
            >
              <span
                class="i-lucide-radio-tower size-4 shrink-0"
                aria-hidden="true"
              />
              <span
                class="flex-1 whitespace-nowrap"
                :class="{ 'lg:sr-only': collapsed }"
              >
                {{ t('AI_AGENT.NAV.CHANNELS') }}
              </span>
            </router-link>
          </li>
        </template>
        <li v-for="link in group.links" :key="link.name">
          <router-link
            :to="{ name: link.name }"
            :class="[LINK_CLASSES, isOnSubpage(link) && CHILD_ACTIVE_CLASSES]"
            :aria-current="isOnSubpage(link) ? 'page' : undefined"
            :aria-label="
              unpublishedSections.includes(link.section)
                ? `${t(`AI_AGENT.NAV.${link.key}`)}, ${t('AI_AGENT.NAV.BADGES.TRAIN')}`
                : undefined
            "
            :exact-active-class="CHILD_ACTIVE_CLASSES"
          >
            <span
              :class="link.icon"
              class="size-4 shrink-0"
              aria-hidden="true"
            />
            <span
              class="flex-1 whitespace-nowrap"
              :class="{ 'lg:sr-only': collapsed }"
            >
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
