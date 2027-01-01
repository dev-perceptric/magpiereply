<script setup>
import { computed, inject, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import aiAgentAPI from 'dashboard/api/aiAgent';
import { useMapGetter } from 'dashboard/composables/store';
import Button from 'dashboard/components-next/button/Button.vue';
import Label from 'dashboard/components-next/label/Label.vue';
import AgentPageHeader from '../components/AgentPageHeader.vue';
import DraftsToReview from '../components/DraftsToReview.vue';
import SectionTitle from '../components/SectionTitle.vue';
import SetUpAgent from '../components/SetUpAgent.vue';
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
    : router.push({ name: 'channels_add', params: { kind: 'website' } });

const ACTIONS = {
  channel_on: () =>
    firstGroup.value
      ? goToDeploy(firstGroup.value.key)
      : router.push({ name: 'channels_index' }),
  content: () => router.push({ name: 'ai_agent_content' }),
  tone: () => router.push({ name: 'ai_agent_agent' }),
  preview: () => openPreview(),
  widget: installWidget,
};

const firstUndone = computed(() => steps.value.find(step => !step.done)?.key);
const isAllDone = computed(() => !firstUndone.value);

// What the setup is doing. It fills in most of the list, so after it only what's left for a person shows.
const phase = ref('start');
const LEFT_AFTER_SETUP = ['preview', 'widget'];
const shownSteps = computed(() => {
  if (phase.value === 'start') return steps.value;
  if (phase.value !== 'ready') return [];
  return steps.value.filter(
    step => !step.done && LEFT_AFTER_SETUP.includes(step.key)
  );
});

const stepKey = step => step.key.toUpperCase();

// The sets of AI drafts still to review.
const changeSets = ref([]);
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

const refresh = () => {
  loadSteps();
  loadChangeSets();
};
onMounted(refresh);
</script>

<template>
  <div class="flex flex-col gap-8 max-w-3xl">
    <AgentPageHeader :title="t('AI_AGENT.GET_STARTED_PAGE.TITLE')" />
    <SetUpAgent @ended="refresh" @phase="phase = $event" />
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
    <router-link
      :to="{ name: 'ai_agent_train_with_ai' }"
      class="flex items-center gap-4 p-4 rounded-xl bg-n-teal-3 transition-colors duration-150 hover:bg-n-teal-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-n-teal-9"
      data-test="train-with-ai"
    >
      <span
        class="i-lucide-graduation-cap size-5 shrink-0 text-n-teal-11"
        aria-hidden="true"
      />
      <span class="flex flex-col flex-1 min-w-0 gap-0.5">
        <span class="font-medium text-body-main text-n-slate-12">
          {{ t('AI_AGENT.GET_STARTED_PAGE.WITH_AI.TITLE') }}
        </span>
        <span class="text-body-main text-n-slate-11 text-pretty">
          {{ t('AI_AGENT.GET_STARTED_PAGE.WITH_AI.BODY') }}
        </span>
      </span>
      <span
        class="flex items-center gap-1 font-medium shrink-0 text-body-main text-n-teal-11"
      >
        {{ t('AI_AGENT.GET_STARTED_PAGE.WITH_AI.OPEN') }}
        <span class="i-lucide-arrow-right size-4" aria-hidden="true" />
      </span>
    </router-link>
    <section v-if="shownSteps.length" class="flex flex-col gap-3">
      <SectionTitle
        icon="i-lucide-list-todo"
        :title="
          phase === 'ready'
            ? t('AI_AGENT.GET_STARTED_PAGE.NEXT_STEPS')
            : t('AI_AGENT.GET_STARTED_PAGE.MANUAL')
        "
      >
        <Button
          v-if="phase === 'start'"
          class="ms-auto"
          size="sm"
          variant="ghost"
          color="slate"
          icon="i-lucide-footprints"
          :label="t('AI_AGENT.GET_STARTED_PAGE.WIZARD')"
          @click="router.push({ name: 'ai_agent_setup' })"
        />
      </SectionTitle>
      <ul
        class="reset-base list-none flex flex-col gap-3"
        data-test="setup-steps"
      >
        <li
          v-for="step in shownSteps"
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
            variant="faded"
            :color="step.key === firstUndone ? 'teal' : 'slate'"
            size="sm"
            @click="ACTIONS[step.key]()"
          />
        </li>
      </ul>
    </section>
  </div>
</template>
