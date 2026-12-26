<script setup>
import { computed, onBeforeUnmount, onMounted, provide, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { useMediaQuery } from '@vueuse/core';
import { BUS_EVENTS } from 'shared/constants/busEvents';
import aiAgentAPI from 'dashboard/api/aiAgent';
import { useAlert } from 'dashboard/composables';
import { useEmitter } from 'dashboard/composables/emitter';
import { useMapGetter } from 'dashboard/composables/store';
import Button from 'dashboard/components-next/button/Button.vue';
import Spinner from 'dashboard/components-next/spinner/Spinner.vue';
import AskAiDialog from './components/AskAiDialog.vue';
import AgentSwitcher from './components/AgentSwitcher.vue';
import AgentNav from './components/AgentNav.vue';
import SetupCard from './components/SetupCard.vue';
import VersionChip from './components/VersionChip.vue';
import { groupsFor } from './constants/channelGroups';
import { setupStepsFrom } from './constants/setupSteps';
import { useNavCollapse } from './composables/useNavCollapse';
import PublishBar from './components/PublishBar.vue';
import PageSteps from './components/PageSteps.vue';
import PreviewPanel from './components/PreviewPanel.vue';
import SidePanel from 'dashboard/components-next/side-panel/SidePanel.vue';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();

const isLoading = ref(true);
const agent = ref(null);
const needs = ref([]);
const setup = ref(null);
const hasPublished = ref(false);
const storeInboxes = useMapGetter('inboxes/getInboxes');
const { isCollapsed, toggleSidebar } = useNavCollapse();
// Train sections with changes that aren't live, as the server names them.
const unpublished = ref([]);
// Goes up each time Train is published, so the Train pages reload their live copy.
const published = ref(0);
// Goes up each time an AI draft is kept, so the open Train page reloads its draft.
const trainChanged = ref(0);
const publishBar = ref(null);
const isPublishing = ref(false);
// True for a few seconds after a publish, so the bar can say everything is live.
const justPublished = ref(false);
const PUBLISHED_NOTICE_MS = 4000;
let publishedTimer = null;
// 'idle', 'saving', 'saved' or 'error' for the page on screen, shown beside its title.
const saveState = ref('idle');
const previewSheet = ref(null);
// Preview sits beside the page on wide screens once opened, and stays open or closed between visits.
// Narrower screens open it as a sheet over the page.
const isWide = useMediaQuery('(min-width: 1280px)');
// The narrow rail is for desktop only; on a phone the menu always shows in full.
const isDesktop = useMediaQuery('(min-width: 1024px)');
const isRail = computed(() => isCollapsed.value && isDesktop.value);
const PREVIEW_OPEN_KEY = 'magpie-preview-open';
// The panel was called Try Magpie before; keep what people chose then.
const OLD_PREVIEW_OPEN_KEY = 'magpie-try-open';
const wasPreviewOpen = () =>
  (localStorage.getItem(PREVIEW_OPEN_KEY) ??
    localStorage.getItem(OLD_PREVIEW_OPEN_KEY)) === 'true';
const isPreviewDocked = ref(wasPreviewOpen());
watch(isPreviewDocked, isOpen =>
  localStorage.setItem(PREVIEW_OPEN_KEY, String(isOpen))
);
const showPreviewDocked = computed(() => isWide.value && isPreviewDocked.value);
const openPreview = () => {
  if (isWide.value) {
    isPreviewDocked.value = true;
  } else {
    previewSheet.value.open();
  }
};

// The pages under the tab read whether Magpie is connected, and ask for fresh badges after a change.
// The setup card is for accounts that haven't connected yet, so it loads either way; with no team the
// agent answers 404 and every step reads as not done.
const loadNeeds = async () => {
  const isConnected = Boolean(agent.value?.connected);
  const [overview, train, releases, setupReply] = await Promise.allSettled([
    isConnected ? aiAgentAPI.overview() : Promise.reject(),
    isConnected ? aiAgentAPI.train() : Promise.reject(),
    isConnected ? aiAgentAPI.releases() : Promise.reject(),
    aiAgentAPI.setup(),
  ]);
  needs.value =
    overview.status === 'fulfilled' ? overview.value.data.needs : [];
  unpublished.value =
    train.status === 'fulfilled' ? train.value.data.unpublished : [];
  // Nothing is published until the first release; if the list can't be read, don't claim that.
  hasPublished.value =
    releases.status === 'fulfilled' ? releases.value.data.live != null : false;
  // An empty reply reads as every step to do; null means setup hasn't been asked for yet.
  setup.value = setupReply.status === 'fulfilled' ? setupReply.value.data : {};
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

// What Ask AI is open with: { request, turn }, both optional. Null while it's closed.
const asking = ref(null);
const openAskAi = ({ request = '', turn = null } = {}) => {
  if (!agent.value?.connected) {
    useAlert(t('AI_AGENT.SET_UP.CONNECT_FIRST'));
    return;
  }
  asking.value = { request, turn };
};
useEmitter(BUS_EVENTS.OPEN_ASK_AI, openAskAi);

// Pages with edits still waiting to save (the Train pages) register here, so a publish saves them first.
const beforePublish = new Set();
const onBeforePublish = flush => {
  beforePublish.add(flush);
  return () => beforePublish.delete(flush);
};

const countOf = kinds =>
  needs.value.filter(need => kinds.includes(need.kind)).length;
const badges = computed(() => ({
  content: countOf(['source_failed']),
  answers: countOf(['question_open']),
  connectors: countOf(['app_failed']),
  train: unpublished.value.length,
  tests: countOf(['test_failing']),
}));

// Name, tone and length are edited on the Agent page, so they count as Agent.
const PAGE_OF_SECTION = { basics: 'agent', customer_data: 'data' };
const unpublishedSections = computed(() => [
  ...new Set(
    unpublished.value.map(section => PAGE_OF_SECTION[section] || section)
  ),
]);

// Setup steps in the order Get started shows them.
const setupSteps = computed(() =>
  setup.value ? setupStepsFrom(setup.value) : []
);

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

// Answers whether it went live.
const publish = async note => {
  isPublishing.value = true;
  try {
    const saved = await Promise.all([...beforePublish].map(flush => flush()));
    if (saved.includes(false)) return false;
    await aiAgentAPI.publishTrain(note);
    published.value += 1;
    useAlert(t('AI_AGENT.PUBLISH.PUBLISHED'));
    justPublished.value = true;
    clearTimeout(publishedTimer);
    publishedTimer = setTimeout(() => {
      justPublished.value = false;
    }, PUBLISHED_NOTICE_MS);
    await loadNeeds();
    return true;
  } catch (error) {
    useAlert(error?.response?.data?.error || t('AI_AGENT.PUBLISH.ERROR'));
    return false;
  } finally {
    isPublishing.value = false;
  }
};

provide('aiAgent', {
  agent,
  reload: loadAgent,
  reloadNeeds: loadNeeds,
  published,
  unpublished,
  trainChanged,
  onBeforePublish,
  openPreview,
  openAskAi,
  hasPublished,
  publish,
  openPublish: () => publishBar.value?.open(),
  saveState,
  sidebar: { isCollapsed, toggleSidebar },
});

// Until a channel is on, every page but Get started and Deploy points there.
const SETUP_PAGES = ['ai_agent_get_started', 'ai_agent_deploy'];
const needsSetup = computed(
  () =>
    agent.value?.available &&
    !agent.value.connected &&
    !SETUP_PAGES.includes(route.name)
);

// The part that scrolls. It stays while pages change, so each page has to start at the top again.
const main = ref(null);

watch(
  () => route.name,
  () => {
    saveState.value = 'idle';
    loadNeeds();
    if (main.value) main.value.scrollTop = 0;
  }
);
onMounted(loadAgent);
onBeforeUnmount(() => clearTimeout(publishedTimer));
</script>

<template>
  <div
    class="flex flex-col w-full h-full overflow-auto bg-n-surface-1 lg:flex-row lg:overflow-hidden"
  >
    <aside
      class="flex flex-col gap-4 shrink-0 px-4 pt-4 lg:py-8 lg:border-e lg:border-n-weak lg:overflow-y-auto"
      :class="isRail ? 'lg:w-16' : 'lg:w-60'"
    >
      <AgentSwitcher v-if="!isRail" />
      <VersionChip
        v-if="!isRail"
        :unpublished-count="unpublishedSections.length"
        :has-published="hasPublished"
      />
      <PublishBar
        v-if="agent?.available && agent.connected"
        ref="publishBar"
        :sections="unpublishedSections"
        :failing-tests="badges.tests"
        :is-publishing="isPublishing"
        :just-published="justPublished"
        :compact="isRail"
        @publish="publish"
      />
      <AgentNav
        :badges="badges"
        :unpublished-sections="unpublishedSections"
        :channel-status="channelStatus"
        :channel-groups="channelGroups.map(group => group.key)"
        :collapsed="isRail"
      />
      <SetupCard v-if="!isRail" :steps="setupSteps" class="mt-auto" />
    </aside>
    <main
      ref="main"
      class="flex-1 min-w-0 px-5 pt-8 pb-24 md:pb-10 lg:px-14 lg:pt-10 lg:overflow-y-auto"
    >
      <div v-if="isLoading" class="flex justify-center py-20">
        <Spinner />
      </div>
      <p
        v-else-if="!agent.available"
        class="py-20 text-center text-body-main text-n-slate-11 text-balance"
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
        <p class="text-body-para text-n-slate-11 text-pretty">
          {{ t('AI_AGENT.LAYOUT.SETUP_BODY') }}
        </p>
        <Button
          color="teal"
          :label="t('AI_AGENT.LAYOUT.SETUP_ACTION')"
          icon="i-lucide-circle-play"
          @click="router.push({ name: 'ai_agent_get_started' })"
        />
      </section>
      <template v-else>
        <div :key="route.name" class="animate-fade-in">
          <router-view />
          <PageSteps />
        </div>
      </template>
    </main>
    <aside
      v-if="agent?.available && agent.connected"
      v-show="showPreviewDocked"
      class="w-80 shrink-0 border-s border-n-weak lg:flex"
    >
      <PreviewPanel class="w-full" closable @close="isPreviewDocked = false" />
    </aside>
    <SidePanel
      ref="previewSheet"
      :title="t('AI_AGENT.PREVIEW.TITLE')"
      width="md"
    >
      <PreviewPanel class="-mx-6 -my-5" :show-title="false" />
    </SidePanel>
    <AskAiDialog
      v-if="asking"
      :request="asking.request"
      :turn="asking.turn"
      @close="asking = null"
    />
  </div>
</template>
