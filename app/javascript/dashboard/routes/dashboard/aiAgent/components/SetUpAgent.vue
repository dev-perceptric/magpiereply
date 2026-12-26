<script setup>
import { computed, inject, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import Button from 'dashboard/components-next/button/Button.vue';
import Spinner from 'dashboard/components-next/spinner/Spinner.vue';
import { useAnswers } from '../composables/useAnswers';
import { useAutoSetup } from '../composables/useAutoSetup';
import { useSetupWizard } from '../composables/useSetupWizard';
import { ORIGIN_ICONS } from '../constants/drafting';
import ConversationsSwitch from './ConversationsSwitch.vue';
import MissedPages from './MissedPages.vue';
import OpenQuestions from './OpenQuestions.vue';
import SectionBranch from './SectionBranch.vue';
import SectionTitle from './SectionTitle.vue';
import SetUpChange from './SetUpChange.vue';
import SetUpProgress from './SetUpProgress.vue';
import SetUpSources from './SetUpSources.vue';
import SetUpSummary from './SetUpSummary.vue';

// One button that learns the business and sets the agent up. It asks only what it couldn't find, and never waits
// for the answer.
const emit = defineEmits(['ended', 'phase']);
const { t } = useI18n();
const route = useRoute();
const { agent, reload, reloadNeeds, trainChanged } = inject('aiAgent');
const isConnected = computed(() => Boolean(agent.value?.connected));

const answers = useAnswers();
const { asking, isSaving, isSearching, save, skip } = answers;
const {
  setup,
  profile,
  usage,
  isLoading,
  isStarting,
  error,
  load,
  loadUsage,
  start,
} = useAutoSetup({
  onLearning: () => answers.load(),
  onEnd: () => {
    answers.load();
    trainChanged.value += 1;
    reloadNeeds();
    emit('ended');
  },
});

const isWorking = computed(() => setup.value?.status === 'working');
const isReady = computed(() => setup.value?.status === 'ready');
// True once someone asks for a new setup from a finished one.
const isRestarting = ref(false);
// 'loading', 'start', 'working' or 'ready'. The rest of the page makes room for it.
const phase = computed(() => {
  if (isLoading.value) return 'loading';
  if (isWorking.value) return 'working';
  return isReady.value && !isRestarting.value ? 'ready' : 'start';
});
watch(phase, now => emit('phase', now), { immediate: true });
// The list takes a moment longer than the summary, which already has the score.
const score = computed(() =>
  answers.isLoading.value
    ? profile.value.answers
    : { answered: answers.known.value.length, total: answers.total.value }
);
const problem = computed(
  () =>
    error.value || (setup.value?.status === 'failed' ? setup.value.error : '')
);
const setupsLeft = computed(() =>
  Math.max(usage.value.builds_limit - usage.value.builds_used, 0)
);

const sources = ref(null);
const includeConversations = ref(false);
const isSavingWebsite = ref(false);
const { saveWebsite } = useSetupWizard(route.params.accountId);
const begin = async () => {
  isSavingWebsite.value = true;
  try {
    // A new account gets its website chat and its agent from the address.
    const isSaved = await sources.value.saveTyped(
      isConnected.value ? null : saveWebsite
    );
    if (!isSaved) return;
    if (!isConnected.value) await reload();
  } finally {
    isSavingWebsite.value = false;
  }
  if (await start(includeConversations.value)) isRestarting.value = false;
};

onMounted(async () => {
  await load();
  if (!isConnected.value) return;
  loadUsage();
  if (isReady.value) answers.load();
});
</script>

<template>
  <div v-if="phase === 'loading'" class="flex justify-center py-10">
    <Spinner />
  </div>
  <template v-else-if="phase === 'working'">
    <section class="flex flex-col gap-3" data-test="working">
      <SectionTitle
        :icon="ORIGIN_ICONS.build"
        :title="t('AI_AGENT.SET_UP.WORKING')"
      >
        <span
          v-tooltip.top="t('AI_AGENT.SET_UP.WORKING_HINT')"
          role="img"
          tabindex="0"
          :aria-label="t('AI_AGENT.SET_UP.WORKING_HINT')"
          class="i-lucide-info size-3.5 shrink-0 text-n-slate-9 cursor-help"
        />
      </SectionTitle>
      <SectionBranch>
        <SetUpProgress
          :stage="setup.stage"
          :is-searching="isSearching || answers.isLoading.value"
        />
      </SectionBranch>
    </section>
    <OpenQuestions
      v-if="setup.stage === 'learning' && !isSearching && asking.length"
      :questions="asking"
      :is-saving="isSaving"
      @save="save"
      @skip="skip"
    />
  </template>
  <template v-else-if="phase === 'ready'">
    <section class="flex flex-col gap-2" data-test="ready">
      <SectionTitle
        :icon="ORIGIN_ICONS.build"
        :title="t('AI_AGENT.SET_UP.READY')"
      />
      <SectionBranch>
        <MissedPages v-if="setup.missed.length" :sections="setup.missed" />
        <SetUpSummary
          :profile="profile"
          :answered="score.answered"
          :total="score.total"
        >
          <template #actions>
            <Button
              variant="ghost"
              color="slate"
              icon="i-lucide-refresh-cw"
              :label="t('AI_AGENT.SET_UP.AGAIN')"
              @click="isRestarting = true"
            />
          </template>
        </SetUpSummary>
      </SectionBranch>
    </section>
    <OpenQuestions
      v-if="asking.length"
      :questions="asking"
      :is-saving="isSaving"
      @save="save"
      @skip="skip"
    />
    <SetUpChange @changed="load" />
  </template>
  <section v-else class="flex flex-col gap-2" data-test="start">
    <SectionTitle
      :icon="ORIGIN_ICONS.build"
      :title="t('AI_AGENT.SET_UP.TITLE')"
    />
    <SectionBranch>
      <SetUpSources ref="sources" :is-connected="isConnected" />
      <ConversationsSwitch v-if="isConnected" v-model="includeConversations" />
      <p
        v-if="problem"
        role="alert"
        class="m-0 text-body-main text-n-ruby-11 text-pretty"
      >
        {{ problem }}
      </p>
      <div class="flex flex-wrap items-center gap-3">
        <Button
          color="teal"
          :icon="problem ? 'i-lucide-refresh-cw' : ORIGIN_ICONS.build"
          :label="
            problem
              ? t('AI_AGENT.SET_UP.TRY_AGAIN')
              : t('AI_AGENT.SET_UP.ACTION')
          "
          :is-loading="isStarting || isSavingWebsite"
          @click="begin"
        />
        <Button
          v-if="isRestarting"
          variant="ghost"
          color="slate"
          :label="t('AI_AGENT.ANSWERS.CANCEL')"
          @click="isRestarting = false"
        />
        <span v-if="usage" class="text-label-small text-n-slate-11 text-pretty">
          {{ t('AI_AGENT.SET_UP.LEFT', { n: setupsLeft }, setupsLeft) }}
        </span>
      </div>
    </SectionBranch>
  </section>
</template>
