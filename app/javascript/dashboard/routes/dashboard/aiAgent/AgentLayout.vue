<script setup>
import { computed, onMounted, provide, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { useMediaQuery } from '@vueuse/core';
import aiAgentAPI from 'dashboard/api/aiAgent';
import { useAlert } from 'dashboard/composables';
import { useMapGetter } from 'dashboard/composables/store';
import Button from 'dashboard/components-next/button/Button.vue';
import Spinner from 'dashboard/components-next/spinner/Spinner.vue';
import AgentNav from './components/AgentNav.vue';
import SetupCard from './components/SetupCard.vue';
import VersionChip from './components/VersionChip.vue';
import { groupsFor } from './constants/channelGroups';
import { useNavCollapse } from './composables/useNavCollapse';
import PublishBar from './components/PublishBar.vue';
import TryPanel from './components/TryPanel.vue';
import SidePanel from 'dashboard/components-next/side-panel/SidePanel.vue';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();

const isLoading = ref(true);
const agent = ref(null);
const needs = ref([]);
const setup = ref(null);
const storeInboxes = useMapGetter('inboxes/getInboxes');
const { isCollapsed, toggleSidebar } = useNavCollapse();
// Train sections with changes that aren't live, as the server names them.
const unpublished = ref([]);
// Goes up each time Train is published, so the Train pages reload their live copy.
const published = ref(0);
const isPublishing = ref(false);
const trySheet = ref(null);
// Try Magpie sits beside the page on wide screens once opened, and stays open or closed between visits.
// Narrower screens open it as a sheet over the page.
const isWide = useMediaQuery('(min-width: 1280px)');
const TRY_OPEN_KEY = 'magpie-try-open';
const isTryDocked = ref(localStorage.getItem(TRY_OPEN_KEY) === 'true');
watch(isTryDocked, isOpen =>
  localStorage.setItem(TRY_OPEN_KEY, String(isOpen))
);
const showTryDocked = computed(() => isWide.value && isTryDocked.value);
const openTry = () => {
  if (isWide.value) {
    isTryDocked.value = true;
  } else {
    trySheet.value.open();
  }
};

// The pages under the tab read whether Magpie is connected, and ask for fresh badges after a change.
const loadNeeds = async () => {
  if (!agent.value?.connected) return;
  const [overview, train, setupReply] = await Promise.allSettled([
    aiAgentAPI.overview(),
    aiAgentAPI.train(),
    aiAgentAPI.setup(),
  ]);
  needs.value =
    overview.status === 'fulfilled' ? overview.value.data.needs : [];
  unpublished.value =
    train.status === 'fulfilled' ? train.value.data.unpublished : [];
  setup.value =
    setupReply.status === 'fulfilled' ? setupReply.value.data : null;
};

const loadAgent = async () => {
  try {
    const { data } = await aiAgentAPI.show();
    agent.value = data;
  } catch {
    agent.value = { available: false };
  } finally {
    isLoading.value = false;
  }
  await loadNeeds();
};

// Pages with edits still waiting to save (the Train pages) register here, so a publish saves them first.
const beforePublish = new Set();
const onBeforePublish = flush => {
  beforePublish.add(flush);
  return () => beforePublish.delete(flush);
};

provide('aiAgent', {
  agent,
  reload: loadAgent,
  reloadNeeds: loadNeeds,
  published,
  onBeforePublish,
});

const countOf = kinds =>
  needs.value.filter(need => kinds.includes(need.kind)).length;
const badges = computed(() => ({
  content: countOf(['source_failed', 'app_failed']),
  train: unpublished.value.length,
  tests: countOf(['test_failing']),
}));

// Name, tone and length are edited on the Guidance page, so they count as Guidance.
const PAGE_OF_SECTION = { basics: 'guidance', customer_data: 'data' };
const unpublishedSections = computed(() => [
  ...new Set(
    unpublished.value.map(section => PAGE_OF_SECTION[section] || section)
  ),
]);

// Setup steps in the order Get started shows them; the widget is reported next to the steps.
const setupSteps = computed(() => {
  if (!setup.value) return [];
  const { steps, widget } = setup.value;
  return ['channel_on', 'content', 'tone', 'preview']
    .map(key => ({ key, done: Boolean(steps[key]) }))
    .concat({ key: 'widget', done: Boolean(widget) });
});

const channelGroups = computed(() => groupsFor(storeInboxes.value));
const modeOfInbox = inboxId =>
  agent.value?.inboxes?.find(inbox => inbox.inbox_id === inboxId)?.mode;
// A channel type is live when Magpie answers on any of its inboxes, draft when it only writes drafts.
const statusOf = group => {
  const modes = group.inboxes.map(inbox => modeOfInbox(inbox.id));
  if (modes.includes('auto')) return 'live';
  return modes.includes('draft') ? 'draft' : 'off';
};
const channelStatus = computed(() =>
  Object.fromEntries(
    channelGroups.value.map(group => [group.key, statusOf(group)])
  )
);

const publish = async () => {
  isPublishing.value = true;
  try {
    const saved = await Promise.all([...beforePublish].map(flush => flush()));
    if (saved.includes(false)) return;
    await aiAgentAPI.publishTrain();
    published.value += 1;
    useAlert(t('AI_AGENT.PUBLISH.PUBLISHED'));
    await loadNeeds();
  } catch (error) {
    useAlert(error?.response?.data?.error || t('AI_AGENT.PUBLISH.ERROR'));
  } finally {
    isPublishing.value = false;
  }
};

// Until a channel is on, every page but Get started and Deploy points there.
const SETUP_PAGES = ['ai_agent_get_started', 'ai_agent_deploy'];
const needsSetup = computed(
  () =>
    agent.value?.available &&
    !agent.value.connected &&
    !SETUP_PAGES.includes(route.name)
);

watch(() => route.name, loadNeeds);
onMounted(loadAgent);
</script>

<template>
  <div
    class="flex flex-col w-full h-full overflow-auto bg-n-surface-1 lg:flex-row lg:overflow-hidden"
  >
    <aside
      class="flex flex-col gap-3 shrink-0 px-4 pt-4 lg:py-6 lg:border-e lg:border-n-weak"
      :class="isCollapsed ? 'lg:w-16' : 'lg:w-52'"
    >
      <Button
        :aria-label="
          isCollapsed ? t('AI_AGENT.NAV.EXPAND') : t('AI_AGENT.NAV.COLLAPSE')
        "
        :icon="
          isCollapsed ? 'i-lucide-panel-left-open' : 'i-lucide-panel-left-close'
        "
        variant="ghost"
        color="slate"
        size="sm"
        class="hidden lg:flex self-end"
        @click="toggleSidebar"
      />
      <VersionChip
        v-if="!isCollapsed"
        :unpublished-count="unpublishedSections.length"
      />
      <AgentNav
        :badges="badges"
        :unpublished-sections="unpublishedSections"
        :channel-status="channelStatus"
        :channel-groups="channelGroups.map(group => group.key)"
        :collapsed="isCollapsed"
      />
      <Button
        v-if="agent?.connected && !showTryDocked"
        :label="t('AI_AGENT.TRY.OPEN')"
        icon="i-lucide-message-square-text"
        variant="outline"
        color="slate"
        size="sm"
        class="hidden lg:flex w-full mt-3"
        @click="openTry"
      />
      <SetupCard v-if="!isCollapsed" :steps="setupSteps" class="mt-auto" />
    </aside>
    <main
      class="flex-1 min-w-0 px-4 pt-6 pb-24 md:pb-6 lg:px-8 lg:overflow-y-auto"
    >
      <div v-if="isLoading" class="flex justify-center py-20">
        <Spinner />
      </div>
      <p
        v-else-if="!agent.available"
        class="py-20 text-center text-body-main text-n-slate-11"
      >
        {{ t('AI_AGENT.LAYOUT.UNAVAILABLE') }}
      </p>
      <section
        v-else-if="needsSetup"
        class="max-w-xl py-16 mx-auto flex flex-col items-start gap-3"
      >
        <h1 class="text-heading-1 text-n-slate-12">
          {{ t('AI_AGENT.LAYOUT.SETUP_TITLE') }}
        </h1>
        <p class="text-body-para text-n-slate-11">
          {{ t('AI_AGENT.LAYOUT.SETUP_BODY') }}
        </p>
        <Button
          :label="t('AI_AGENT.LAYOUT.SETUP_ACTION')"
          icon="i-lucide-circle-play"
          @click="router.push({ name: 'ai_agent_get_started' })"
        />
      </section>
      <template v-else>
        <div v-if="agent.connected" class="flex justify-end mb-4 lg:hidden">
          <Button
            :label="t('AI_AGENT.TRY.OPEN')"
            icon="i-lucide-message-square-text"
            variant="outline"
            color="slate"
            size="sm"
            @click="openTry"
          />
        </div>
        <PublishBar
          :sections="unpublishedSections"
          :failing-tests="badges.tests"
          :is-publishing="isPublishing"
          @publish="publish"
        />
        <router-view />
      </template>
    </main>
    <aside
      v-if="agent?.available && agent.connected"
      v-show="showTryDocked"
      class="w-80 shrink-0 border-s border-n-weak lg:flex"
    >
      <TryPanel class="w-full" closable @close="isTryDocked = false" />
    </aside>
    <SidePanel ref="trySheet" :title="t('AI_AGENT.TRY.TITLE')" width="md">
      <TryPanel class="-mx-6 -my-5" :show-title="false" />
    </SidePanel>
  </div>
</template>
