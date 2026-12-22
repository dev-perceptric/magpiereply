<script setup>
import { computed, inject, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import aiAgentAPI from 'dashboard/api/aiAgent';
import { useMapGetter } from 'dashboard/composables/store';
import Button from 'dashboard/components-next/button/Button.vue';
import Label from 'dashboard/components-next/label/Label.vue';
import AgentPageHeader from '../components/AgentPageHeader.vue';
import BuildMyAgent from '../components/BuildMyAgent.vue';
import DraftsToReview from '../components/DraftsToReview.vue';
import { groupsFor } from '../constants/channelGroups';
import { SETUP_STEP_ICONS, setupStepsFrom } from '../constants/setupSteps';

const { t } = useI18n();
const router = useRouter();
const { agent, openPreview } = inject('aiAgent');

const storeInboxes = useMapGetter('inboxes/getInboxes');
// Until the answer comes, and when there is none (no team yet), nothing is done.
const steps = ref(setupStepsFrom(null));

const firstGroup = computed(() => groupsFor(storeInboxes.value)[0]);

const goToDeploy = channel =>
  router.push({ name: 'ai_agent_deploy', params: { channel } });

// The widget code lives on the chat Deploy page, which needs a website inbox.
const installWidget = () =>
  storeInboxes.value.some(inbox => inbox.channel_type === 'Channel::WebWidget')
    ? goToDeploy('chat')
    : router.push({ name: 'settings_inbox_new' });

const ACTIONS = {
  channel_on: () =>
    firstGroup.value
      ? goToDeploy(firstGroup.value.key)
      : router.push({ name: 'settings_inbox_list' }),
  content: () => router.push({ name: 'ai_agent_content' }),
  tone: () => router.push({ name: 'ai_agent_agent' }),
  preview: () => openPreview(),
  widget: installWidget,
};

const firstUndone = computed(() => steps.value.find(step => !step.done)?.key);
const isAllDone = computed(() => !firstUndone.value);

const stepKey = step => step.key.toUpperCase();

// The sets of AI drafts, for the ones still to review and a build that's still running.
const changeSets = ref([]);
const runningBuild = computed(
  () =>
    changeSets.value.find(
      set => set.origin === 'build' && set.status === 'working'
    ) ?? null
);
const setsToReview = computed(() =>
  changeSets.value.filter(set => set.counts.pending > 0)
);
const loadChangeSets = async () => {
  if (!agent.value?.connected) return;
  try {
    const { data } = await aiAgentAPI.changeSets();
    changeSets.value = data.sets;
  } catch {
    // The drafts are extra here, so the rest of the page works without them.
    changeSets.value = [];
  }
};

const loadSteps = async () => {
  try {
    const { data } = await aiAgentAPI.setup();
    steps.value = setupStepsFrom(data);
  } catch {
    // The setup answer needs a team; without one every step is still to do.
    steps.value = setupStepsFrom(null);
  }
};

onMounted(() => {
  loadSteps();
  loadChangeSets();
});
</script>

<template>
  <div class="flex flex-col gap-8 max-w-3xl">
    <AgentPageHeader :title="t('AI_AGENT.GET_STARTED_PAGE.TITLE')" />
    <div class="flex flex-col gap-2">
      <h2 class="flex items-center gap-2 m-0 text-heading-1 text-n-slate-12">
        <span
          class="i-lucide-bird size-5 shrink-0 text-n-teal-9"
          aria-hidden="true"
        />
        {{ t('AI_AGENT.GET_STARTED_PAGE.HEADING') }}
      </h2>
    </div>
    <BuildMyAgent v-if="agent?.connected" :running="runningBuild" />
    <p v-else class="m-0 text-body-main text-n-slate-11 text-pretty">
      {{ t('AI_AGENT.BUILD.CONNECT_FIRST') }}
    </p>
    <DraftsToReview v-if="setsToReview.length" :sets="setsToReview" />
    <div v-if="isAllDone" class="flex flex-wrap items-center gap-3">
      <Label :label="t('AI_AGENT.GET_STARTED_PAGE.ALL_SET')" color="teal">
        <template #icon>
          <span class="i-lucide-party-popper size-3" aria-hidden="true" />
        </template>
      </Label>
      <router-link
        :to="{ name: 'ai_agent_overview' }"
        class="flex items-center gap-1 text-body-main text-n-teal-11 hover:underline text-pretty"
      >
        <span class="i-lucide-chart-line size-4" aria-hidden="true" />
        {{ t('AI_AGENT.GET_STARTED_PAGE.SEE_OVERVIEW') }}
      </router-link>
    </div>
    <ul
      class="reset-base list-none flex flex-col gap-3"
      data-test="setup-steps"
    >
      <li
        v-for="step in steps"
        :key="step.key"
        class="flex items-center gap-4 p-4 rounded-xl outline outline-1 outline-n-weak bg-n-solid-1"
      >
        <span
          class="flex items-center justify-center size-9 rounded-full shrink-0 bg-n-alpha-2"
        >
          <span
            :class="SETUP_STEP_ICONS[step.key]"
            class="size-5 text-n-slate-11"
            aria-hidden="true"
          />
        </span>
        <div class="flex flex-col flex-1 min-w-0 gap-0.5">
          <p
            class="flex items-center gap-2 m-0 text-body-main font-medium text-n-slate-12 text-pretty"
          >
            <span
              :class="
                step.done
                  ? 'i-lucide-circle-check text-n-teal-9'
                  : 'i-lucide-circle text-n-slate-8'
              "
              class="size-4 shrink-0"
              aria-hidden="true"
            />
            {{ t(`AI_AGENT.SETUP_CARD.STEPS.${stepKey(step)}`) }}
            <span class="sr-only">
              {{
                step.done
                  ? t('AI_AGENT.GET_STARTED_PAGE.DONE')
                  : t('AI_AGENT.GET_STARTED_PAGE.TO_DO')
              }}
            </span>
          </p>
          <p class="m-0 text-body-main text-n-slate-11 text-pretty">
            {{ t(`AI_AGENT.GET_STARTED_PAGE.HELP.${stepKey(step)}`) }}
          </p>
        </div>
        <Button
          v-if="step.done"
          :label="t('AI_AGENT.GET_STARTED_PAGE.OPEN')"
          :icon="
            step.key === 'preview'
              ? 'i-lucide-message-square-text'
              : 'i-lucide-external-link'
          "
          variant="ghost"
          color="slate"
          size="sm"
          @click="ACTIONS[step.key]()"
        />
        <Button
          v-else
          :label="t('AI_AGENT.GET_STARTED_PAGE.DO_IT')"
          :icon="
            step.key === 'preview'
              ? 'i-lucide-message-square-text'
              : 'i-lucide-arrow-right'
          "
          :trailing-icon="step.key !== 'preview'"
          :variant="step.key === firstUndone ? 'solid' : 'faded'"
          :color="step.key === firstUndone ? 'teal' : 'slate'"
          size="sm"
          @click="ACTIONS[step.key]()"
        />
      </li>
    </ul>
  </div>
</template>
