<script setup>
import { computed, onMounted, provide, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import aiAgentAPI from 'dashboard/api/aiAgent';
import { useAlert } from 'dashboard/composables';
import Button from 'dashboard/components-next/button/Button.vue';
import Spinner from 'dashboard/components-next/spinner/Spinner.vue';
import AgentNav from './components/AgentNav.vue';
import PublishBar from './components/PublishBar.vue';
import TryPanel from './components/TryPanel.vue';
import SidePanel from 'dashboard/components-next/side-panel/SidePanel.vue';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();

const isLoading = ref(true);
const agent = ref(null);
const needs = ref([]);
// Goes up each time behavior is published, so the Behavior page reloads.
const published = ref(0);
const isPublishing = ref(false);
const trySheet = ref(null);

// The pages under the tab read whether Magpie is connected, and ask for fresh badges after a change.
const loadNeeds = async () => {
  if (!agent.value?.connected) return;
  try {
    const { data } = await aiAgentAPI.overview();
    needs.value = data.needs;
  } catch {
    needs.value = [];
  }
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

// Pages with edits still waiting to save (Behavior) register here, so a publish saves them first.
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
  knowledge: countOf(['source_failed', 'app_failed']),
  behavior: countOf(['unpublished']),
  tests: countOf(['test_failing']),
}));

const publish = async () => {
  isPublishing.value = true;
  try {
    const saved = await Promise.all([...beforePublish].map(flush => flush()));
    if (saved.includes(false)) return;
    await aiAgentAPI.publishBehavior();
    published.value += 1;
    useAlert(t('AI_AGENT.PUBLISH.PUBLISHED'));
    await loadNeeds();
  } catch (error) {
    useAlert(error?.response?.data?.error || t('AI_AGENT.PUBLISH.ERROR'));
  } finally {
    isPublishing.value = false;
  }
};

// Until a channel is on, every page but Channels points there.
const needsSetup = computed(
  () =>
    agent.value?.available &&
    !agent.value.connected &&
    route.name !== 'ai_agent_channels'
);

watch(() => route.name, loadNeeds);
onMounted(loadAgent);
</script>

<template>
  <div
    class="flex flex-col w-full h-full overflow-auto bg-n-surface-1 lg:flex-row lg:overflow-hidden"
  >
    <aside
      class="shrink-0 px-4 pt-4 lg:w-52 lg:py-6 lg:border-e lg:border-n-weak"
    >
      <AgentNav :badges="badges" />
    </aside>
    <main class="flex-1 min-w-0 px-4 py-6 lg:px-8 lg:overflow-y-auto">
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
          @click="router.push({ name: 'ai_agent_channels' })"
        />
      </section>
      <template v-else>
        <div class="flex justify-end mb-4 xl:hidden">
          <Button
            :label="t('AI_AGENT.TRY.OPEN')"
            icon="i-lucide-message-square-text"
            variant="outline"
            color="slate"
            size="sm"
            @click="trySheet.open()"
          />
        </div>
        <PublishBar
          :unpublished="badges.behavior > 0"
          :failing-tests="badges.tests"
          :is-publishing="isPublishing"
          @publish="publish"
        />
        <router-view />
      </template>
    </main>
    <aside
      v-if="agent?.available && agent.connected"
      class="hidden xl:flex w-80 shrink-0 border-s border-n-weak"
    >
      <TryPanel class="w-full" />
    </aside>
    <SidePanel ref="trySheet" :title="t('AI_AGENT.TRY.TITLE')" width="md">
      <TryPanel class="-mx-6 -my-5" :show-title="false" />
    </SidePanel>
  </div>
</template>
