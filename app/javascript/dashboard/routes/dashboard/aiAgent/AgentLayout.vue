<script setup>
import { computed, onMounted, provide, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import aiAgentAPI from 'dashboard/api/aiAgent';
import Button from 'dashboard/components-next/button/Button.vue';
import Spinner from 'dashboard/components-next/spinner/Spinner.vue';
import AgentNav from './components/AgentNav.vue';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();

const isLoading = ref(true);
const agent = ref(null);
const needs = ref([]);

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

provide('aiAgent', { agent, reload: loadAgent, reloadNeeds: loadNeeds });

const countOf = kinds =>
  needs.value.filter(need => kinds.includes(need.kind)).length;
const badges = computed(() => ({
  knowledge: countOf(['source_failed', 'app_failed']),
  behavior: countOf(['unpublished']),
  tests: countOf(['test_failing']),
}));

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
    class="flex flex-col w-full h-full overflow-auto bg-n-surface-1 lg:flex-row"
  >
    <aside
      class="shrink-0 px-4 pt-4 lg:w-52 lg:py-6 lg:border-e lg:border-n-weak"
    >
      <AgentNav :badges="badges" />
    </aside>
    <main class="flex-1 min-w-0 px-4 py-6 lg:px-8">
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
      <router-view v-else />
    </main>
  </div>
</template>
