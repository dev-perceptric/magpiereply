<script setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { useEventListener } from '@vueuse/core';
import { GROUP_ICONS } from '../constants/channelGroups';
import { useNavCollapse } from '../composables/useNavCollapse';
import {
  AGENT,
  GET_STARTED,
  GROUPS,
  GROUP_ICON_COLORS,
} from '../constants/navigation';

const props = defineProps({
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
const router = useRouter();
const { isFolded, toggle } = useNavCollapse();

// The page finder at the top of the menu: typing narrows the menu to matching pages,
// Enter opens the first one and Escape clears it. '/' anywhere outside a field jumps to it.
const query = ref('');
const finder = ref(null);
const needle = computed(() => query.value.trim().toLocaleLowerCase());
const isFinding = computed(() => needle.value.length > 0);
const labelOf = link => t(`AI_AGENT.NAV.${link.key}`);
const deployLabelOf = key =>
  t(`AI_AGENT.NAV.DEPLOY_GROUPS.${key.toUpperCase()}`);
const found = label =>
  !isFinding.value || label.toLocaleLowerCase().includes(needle.value);
const linksOf = group =>
  (group.links ?? []).filter(link => found(labelOf(link)));
const channelsShown = computed(() =>
  props.channelGroups.filter(key => found(deployLabelOf(key)))
);
const isGroupShown = group => {
  if (!isFinding.value) return true;
  if (group.key === 'DEPLOY') return channelsShown.value.length > 0;
  return linksOf(group).length > 0;
};
const isGroupOpen = group => isFinding.value || !isFolded(group.key);

const firstFound = computed(() => {
  const page = [GET_STARTED, AGENT, ...GROUPS.flatMap(linksOf)].find(link =>
    found(labelOf(link))
  );
  if (page) return { name: page.name };
  const channel = channelsShown.value[0];
  return channel ? { name: 'ai_agent_deploy', params: { channel } } : null;
});

const clearFinder = () => {
  query.value = '';
};
const openFirstFound = () => {
  if (!firstFound.value) return;
  router.push(firstFound.value);
  clearFinder();
  finder.value?.blur();
};

const FIELD_SELECTOR = 'input, textarea, select, [contenteditable="true"]';
useEventListener(document, 'keydown', event => {
  if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey)
    return;
  if (event.target?.closest?.(FIELD_SELECTOR)) return;
  if (!finder.value) return;
  event.preventDefault();
  finder.value.focus();
});

// A folded group still says when a page inside it needs a look.
const hasUnpublishedIn = group =>
  (group.links ?? []).some(link =>
    props.unpublishedSections.includes(link.section)
  );
const troubleIn = group =>
  (group.links ?? []).reduce(
    (sum, link) => sum + (link.badge ? props.badges[link.badge] || 0 : 0),
    0
  );
const isFoldedSummaryShown = group => !isFinding.value && isFolded(group.key);

const isCurrent = link =>
  route?.name === link.name || Boolean(link.subpages?.includes(route?.name));
const isCurrentChannel = key =>
  route?.name === 'ai_agent_deploy' && route?.params?.channel === key;

const STATUS_DOT_CLASSES = {
  live: 'bg-n-teal-9',
  draft: 'bg-n-amber-9',
  off: 'bg-n-slate-7',
};

// Trouble is red. Not published is only news, so it's an amber dot, the same as a draft channel.
const BADGE_COLORS = {
  content: 'bg-n-ruby-9 text-white',
  connectors: 'bg-n-ruby-9 text-white',
  tests: 'bg-n-ruby-9 text-white',
};

const ACTIVE_CLASSES = 'bg-n-teal-3 !text-n-teal-11 font-medium';

const UNPUBLISHED_DOT_CLASSES = 'size-2 rounded-full bg-n-amber-9';

// A page reached from a link, such as one procedure, keeps that link marked as the current one.
const isOnSubpage = link => Boolean(link.subpages?.includes(route.name));

const CHILD_ACTIVE_CLASSES = ACTIVE_CLASSES;

const LINK_CLASSES =
  'flex items-center gap-2.5 px-2 h-8 rounded-md text-body-main text-n-slate-11 transition-[background-color,color,transform] duration-150 active:scale-[0.98] hover:bg-n-alpha-1 hover:text-n-slate-12 focus-visible:outline focus-visible:outline-2 focus-visible:outline-n-teal-9';
</script>

<template>
  <nav :aria-label="t('AI_AGENT.NAV.LABEL')" class="flex flex-col gap-0.5">
    <div v-if="!collapsed" class="relative flex items-center mb-2">
      <span
        class="i-lucide-search absolute size-3.5 start-2 text-n-slate-10 pointer-events-none"
        aria-hidden="true"
      />
      <input
        ref="finder"
        v-model="query"
        type="search"
        :placeholder="t('AI_AGENT.NAV.FIND')"
        :aria-label="t('AI_AGENT.NAV.FIND')"
        class="reset-base !m-0 w-full h-7 !ps-7 !pe-7 !rounded-md !border-0 !bg-n-alpha-1 text-body-main text-n-slate-12 placeholder:text-n-slate-10 outline-none transition-shadow duration-150 focus:!ring-1 focus:!ring-n-teal-8 text-pretty"
        @keydown.enter.prevent="openFirstFound"
        @keydown.esc="clearFinder"
      />
      <kbd
        v-if="!query"
        class="absolute end-2 px-1 rounded text-label-small text-n-slate-10 outline outline-1 outline-n-weak pointer-events-none text-pretty"
        aria-hidden="true"
      >
        /
      </kbd>
    </div>
    <p
      v-if="isFinding && !firstFound"
      class="px-2 py-1 mb-0 text-label-small text-n-slate-10 text-pretty"
    >
      {{ t('AI_AGENT.NAV.NOTHING_FOUND') }}
    </p>
    <router-link
      v-if="found(labelOf(GET_STARTED))"
      :to="{ name: GET_STARTED.name }"
      :class="LINK_CLASSES"
      :exact-active-class="ACTIVE_CLASSES"
    >
      <span
        :class="[
          GET_STARTED.icon,
          isCurrent(GET_STARTED) && GROUP_ICON_COLORS.TOP,
        ]"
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
      v-if="found(labelOf(AGENT))"
      :to="{ name: AGENT.name }"
      :class="LINK_CLASSES"
      :aria-label="
        unpublishedSections.includes(AGENT.section)
          ? `${t(`AI_AGENT.NAV.${AGENT.key}`)}, ${t('AI_AGENT.NAV.BADGES.TRAIN')}`
          : undefined
      "
      :exact-active-class="ACTIVE_CLASSES"
    >
      <span
        :class="[AGENT.icon, isCurrent(AGENT) && GROUP_ICON_COLORS.TOP]"
        class="size-4 shrink-0"
        aria-hidden="true"
      />
      <span
        class="flex-1 whitespace-nowrap"
        :class="{ 'lg:sr-only': collapsed }"
      >
        {{ t(`AI_AGENT.NAV.${AGENT.key}`) }}
      </span>
      <span
        v-if="unpublishedSections.includes(AGENT.section)"
        :class="UNPUBLISHED_DOT_CLASSES"
        aria-hidden="true"
      />
    </router-link>
    <div
      v-for="group in GROUPS"
      v-show="isGroupShown(group)"
      :key="group.key"
      class="flex flex-col gap-0.5"
    >
      <button
        v-if="!collapsed"
        type="button"
        :aria-expanded="isGroupOpen(group)"
        class="flex items-center gap-2.5 px-2 h-7 mt-5 rounded-md text-label-small text-n-slate-10 transition-colors hover:bg-n-alpha-1 hover:text-n-slate-12 focus-visible:outline focus-visible:outline-2 focus-visible:outline-n-teal-9 text-pretty"
        @click="toggle(group.key)"
      >
        <span :class="group.icon" class="size-4 shrink-0" aria-hidden="true" />
        <span class="flex-1 text-start">
          {{ t(`AI_AGENT.NAV.GROUPS.${group.key}`) }}
        </span>
        <span
          v-if="isFoldedSummaryShown(group) && troubleIn(group) > 0"
          class="min-w-5 h-5 px-1.5 rounded-full text-label-small flex items-center justify-center bg-n-ruby-9 text-white text-pretty"
        >
          {{ troubleIn(group) }}
        </span>
        <span
          v-else-if="isFoldedSummaryShown(group) && hasUnpublishedIn(group)"
          :class="UNPUBLISHED_DOT_CLASSES"
        />
        <span
          :class="
            !isGroupOpen(group)
              ? 'i-lucide-chevron-right'
              : 'i-lucide-chevron-down'
          "
          class="size-3.5 shrink-0 opacity-60"
          aria-hidden="true"
        />
      </button>
      <ul
        v-if="collapsed || isGroupOpen(group)"
        class="reset-base list-none flex flex-col gap-0.5 animate-fade-in"
        :class="{ 'ms-3': !collapsed }"
      >
        <template v-if="group.key === 'DEPLOY'">
          <li v-for="key in channelsShown" :key="key">
            <router-link
              :to="{ name: 'ai_agent_deploy', params: { channel: key } }"
              :class="LINK_CLASSES"
              :aria-label="`${t(`AI_AGENT.NAV.DEPLOY_GROUPS.${key.toUpperCase()}`)}, ${t(`AI_AGENT.NAV.CHANNEL_STATUS.${(channelStatus[key] || 'off').toUpperCase()}`)}`"
              :exact-active-class="CHILD_ACTIVE_CLASSES"
            >
              <span
                :class="[
                  GROUP_ICONS[key],
                  isCurrentChannel(key) && GROUP_ICON_COLORS.DEPLOY,
                ]"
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
          <li v-if="channelGroups.length === 0 && !isFinding">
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
        <li v-for="link in linksOf(group)" :key="link.name">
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
              :class="[
                link.icon,
                isCurrent(link) && GROUP_ICON_COLORS[group.key],
              ]"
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
              :class="UNPUBLISHED_DOT_CLASSES"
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
              class="min-w-5 h-5 px-1.5 rounded-full text-label-small flex items-center justify-center text-pretty"
            >
              {{ badges[link.badge] }}
            </span>
          </router-link>
        </li>
      </ul>
    </div>
  </nav>
</template>
