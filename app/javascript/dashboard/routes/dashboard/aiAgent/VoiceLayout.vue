<script setup>
import { computed, onMounted, provide, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { useMediaQuery } from '@vueuse/core';
import voiceAgentsAPI from 'dashboard/api/voiceAgents';
import { useAlert } from 'dashboard/composables';
import Button from 'dashboard/components-next/button/Button.vue';
import SidePanel from 'dashboard/components-next/side-panel/SidePanel.vue';
import Spinner from 'dashboard/components-next/spinner/Spinner.vue';
import AgentSwitcher from './components/AgentSwitcher.vue';
import PageSteps from './components/PageSteps.vue';
import TestCallPanel from './components/voice/TestCallPanel.vue';
import VoiceNav from './components/voice/VoiceNav.vue';
import { useNavCollapse } from './composables/useNavCollapse';
import { useVoiceAgents } from './composables/useVoiceAgents';
import { useVoiceDraft } from './composables/useVoiceDraft';
import { VOICE_PAGES } from './constants/navigation';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const { agents } = useVoiceAgents();
const { isCollapsed, toggleSidebar } = useNavCollapse();

// Empty for a moment while the page is being left.
const agentId = computed(() => route.params.agentId);
const {
  agent,
  draft,
  isLoading,
  isMissing,
  error,
  saveState,
  load,
  save,
  reasonFor,
} = useVoiceDraft(agentId);

// The menu's list follows a new name or status without asking the server again.
watch(agent, changed => {
  agents.value = agents.value.map(known =>
    known.id === changed?.id ? changed : known
  );
});

// Voices, languages, models and limits.
const options = ref(null);
const optionsFailed = ref(false);
const loadOptions = async () => {
  try {
    const { data } = await voiceAgentsAPI.editorOptions();
    options.value = data;
  } catch {
    optionsFailed.value = true;
  }
};

const isPublishing = ref(false);
const publish = async () => {
  isPublishing.value = true;
  try {
    if (!(await save())) return;
    const { data } = await voiceAgentsAPI.publishAgent(agent.value.id);
    agent.value = data.agent;
    useAlert(t('AI_AGENT.VOICE.PUBLISHED'));
  } catch (failure) {
    useAlert(reasonFor(failure));
  } finally {
    isPublishing.value = false;
  }
};

// The test call sits beside the page on wide screens and opens over it on narrower ones.
const isWide = useMediaQuery('(min-width: 1280px)');
const isDesktop = useMediaQuery('(min-width: 1024px)');
const isRail = computed(() => isCollapsed.value && isDesktop.value);
const isTestOpen = ref(false);
const testSheet = ref(null);
const openTest = () => {
  isTestOpen.value = true;
  if (!isWide.value) testSheet.value?.open();
};

provide('aiAgent', {
  saveState,
  openPreview: openTest,
  previewKey: 'TEST_CALL',
  previewIcon: 'i-lucide-phone',
  sidebar: { isCollapsed, toggleSidebar },
});
provide('voiceAgent', { agent, draft, options, save, openTest });

const main = ref(null);
watch(
  () => route.name,
  () => {
    if (main.value) main.value.scrollTop = 0;
  }
);
const isReady = computed(() => draft.value && options.value);
const hasFailed = computed(() => isMissing.value || optionsFailed.value);

onMounted(() => {
  load();
  loadOptions();
});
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
      <Button
        v-if="agent?.unpublished"
        :label="isRail ? undefined : t('AI_AGENT.PUBLISH.ACTION')"
        :aria-label="t('AI_AGENT.PUBLISH.ACTION')"
        :is-loading="isPublishing"
        icon="i-lucide-rocket"
        color="teal"
        size="sm"
        class="w-full justify-center"
        @click="publish"
      />
      <p
        v-else-if="agent && !isRail"
        class="flex items-center gap-2 px-2 m-0 text-body-main text-n-slate-11"
      >
        <span class="size-2 rounded-full bg-n-teal-9" aria-hidden="true" />
        {{ t('AI_AGENT.AGENTS.STATUS.LIVE') }}
      </p>
      <VoiceNav :collapsed="isRail" />
    </aside>
    <main
      ref="main"
      class="flex-1 min-w-0 px-5 pt-8 pb-24 md:pb-10 lg:px-14 lg:pt-10 lg:overflow-y-auto"
    >
      <section
        v-if="hasFailed"
        class="flex flex-col items-center gap-3 py-20 text-center"
      >
        <p class="m-0 text-body-main text-n-slate-11 text-balance">
          {{ t('AI_AGENT.VOICE.UNAVAILABLE') }}
        </p>
        <Button
          :label="t('AI_AGENT.AGENTS.ALL')"
          icon="i-lucide-layout-grid"
          color="slate"
          variant="faded"
          size="sm"
          @click="router.push({ name: 'ai_agent_agents' })"
        />
      </section>
      <div v-else-if="isLoading || !isReady" class="flex justify-center py-20">
        <Spinner />
      </div>
      <template v-else>
        <p
          v-if="error"
          role="alert"
          class="sticky top-0 z-10 flex items-center gap-2 px-3 py-2 mb-4 max-w-3xl rounded-lg bg-n-ruby-3 text-body-main text-n-ruby-11 text-pretty"
        >
          <span
            class="i-lucide-circle-alert size-4 shrink-0"
            aria-hidden="true"
          />
          {{ error }}
        </p>
        <div :key="route.path" class="animate-fade-in">
          <router-view />
          <PageSteps :pages="VOICE_PAGES" />
        </div>
      </template>
    </main>
    <aside
      v-if="isWide && isTestOpen && isReady"
      class="w-80 shrink-0 border-s border-n-weak"
    >
      <TestCallPanel closable @close="isTestOpen = false" />
    </aside>
    <SidePanel
      v-if="!isWide"
      ref="testSheet"
      :title="t('AI_AGENT.HEADER.TEST_CALL')"
      width="md"
      @close="isTestOpen = false"
    >
      <TestCallPanel v-if="isTestOpen && isReady" class="-mx-6 -my-5" />
    </SidePanel>
  </div>
</template>
