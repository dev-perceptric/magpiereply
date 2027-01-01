<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import AgentPageHeader from '../components/AgentPageHeader.vue';
import SectionBranch from '../components/SectionBranch.vue';
import SectionTitle from '../components/SectionTitle.vue';
import ConnectSteps from '../components/train-with-ai/ConnectSteps.vue';
import NumberedSteps from '../components/train-with-ai/NumberedSteps.vue';
import PasteAnswer from '../components/train-with-ai/PasteAnswer.vue';
import SignInSteps from '../components/train-with-ai/SignInSteps.vue';
import TrainingJobs from '../components/train-with-ai/TrainingJobs.vue';
import WizardChoice from '../components/wizard/WizardChoice.vue';
import {
  AI_APPS,
  AI_APP_ICONS,
  jobsFor,
  needsPaste,
} from '../constants/aiAppTraining';
import { useSignInUrl } from '../composables/useSignInUrl';
import {
  readTrainingProgress,
  saveTrainingProgress,
} from '../helpers/trainingProgress';

// The full guide to training Magpie from ChatGPT or Claude. It's the one page here that explains at length, because
// most of the work happens in another app.
const { t } = useI18n();
const route = useRoute();
const accountId = route.params.accountId;
const COPY = 'AI_AGENT.TRAIN_WITH_AI';

const saved = readTrainingProgress(accountId);
const app = ref(AI_APPS.includes(saved.app) ? saved.app : AI_APPS[0]);
const done = ref(saved.done);
watch([app, done], () =>
  saveTrainingProgress(accountId, { app: app.value, done: done.value })
);

const isPasted = computed(() => needsPaste(app.value));
const jobs = computed(() => jobsFor(app.value));
const doneCount = computed(
  () => jobs.value.filter(job => done.value.includes(job.key)).length
);

const list = (group, keys) =>
  keys.map(key => ({ key, text: t(`${COPY}.${group}.${key}`) }));
const limits = computed(() => list('LIMITS', ['CAN', 'CANNOT', 'PRIVATE']));
const pasteSteps = computed(() =>
  list('PASTE_STEPS', ['COPY', 'TALK', 'FINAL', 'PASTE'])
);
const finishSteps = computed(() =>
  list('FINISH', ['REVIEW', 'TEST', 'PUBLISH', 'DRAFT'])
);
const PROBLEMS = {
  claude: ['NO_CONNECTION', 'NO_TOOLS', 'LEFT_OUT', 'SAME', 'FULL'],
  claude_code: ['NO_CONNECTION', 'NO_TOOLS', 'LEFT_OUT', 'SAME', 'FULL'],
  chatgpt: ['UNREADABLE', 'LEFT_OUT', 'SAME', 'FULL'],
};
// These two have another fix once an AI app can sign in, because a key is no longer the usual cause.
const SIGN_IN_PROBLEMS = {
  NO_CONNECTION: 'NO_CONNECTION_SIGN_IN',
  NO_TOOLS: 'NO_TOOLS_SIGN_IN',
};

const { signInUrl, loadSignInUrl } = useSignInUrl();
const problems = computed(() =>
  PROBLEMS[app.value].map(
    problem => (signInUrl.value && SIGN_IN_PROBLEMS[problem]) || problem
  )
);
onMounted(loadSignInUrl);
</script>

<template>
  <div class="flex flex-col gap-8 max-w-3xl">
    <AgentPageHeader :title="t(`${COPY}.TITLE`)" />

    <section class="flex flex-col gap-3">
      <SectionTitle icon="i-lucide-app-window" :title="t(`${COPY}.PICK`)" />
      <SectionBranch>
        <div
          role="radiogroup"
          :aria-label="t(`${COPY}.PICK`)"
          class="flex flex-col gap-2.5"
        >
          <WizardChoice
            v-for="option in AI_APPS"
            :key="option"
            :title="t(`${COPY}.APPS.${option.toUpperCase()}.NAME`)"
            :help="t(`${COPY}.APPS.${option.toUpperCase()}.HELP`)"
            :icon="AI_APP_ICONS[option]"
            :chosen="app === option"
            @choose="app = option"
          />
        </div>
        <ul class="flex flex-col gap-2 p-0 m-0 list-none reset-base">
          <li
            v-for="limit in limits"
            :key="limit.key"
            class="flex items-start gap-2 text-body-main text-n-slate-11 text-pretty"
          >
            <span
              class="i-lucide-shield-check size-4 mt-0.5 shrink-0 text-n-teal-10"
              aria-hidden="true"
            />
            {{ limit.text }}
          </li>
        </ul>
      </SectionBranch>
    </section>

    <section class="flex flex-col gap-3">
      <SectionTitle
        :icon="isPasted ? 'i-lucide-clipboard-paste' : 'i-lucide-plug-zap'"
        :title="t(isPasted ? `${COPY}.HOW_PASTE` : `${COPY}.HOW_CONNECT`)"
      />
      <SectionBranch>
        <NumberedSteps v-if="isPasted" :steps="pasteSteps">
          <template #PASTE><PasteAnswer /></template>
        </NumberedSteps>
        <SignInSteps
          v-else-if="signInUrl"
          :key="app"
          :app="app"
          :url="signInUrl"
        />
        <ConnectSteps v-else :key="app" :app="app" />
      </SectionBranch>
    </section>

    <section class="flex flex-col gap-3">
      <SectionTitle icon="i-lucide-graduation-cap" :title="t(`${COPY}.TEACH`)">
        <span class="text-label-small text-n-slate-11">
          {{ t(`${COPY}.PROGRESS`, { done: doneCount, total: jobs.length }) }}
        </span>
      </SectionTitle>
      <SectionBranch>
        <TrainingJobs
          :key="app"
          v-model:done="done"
          :app="app"
          :initial="String(route.query.job ?? '')"
        />
      </SectionBranch>
    </section>

    <section class="flex flex-col gap-3">
      <SectionTitle icon="i-lucide-rocket" :title="t(`${COPY}.GO_LIVE`)" />
      <SectionBranch><NumberedSteps :steps="finishSteps" /></SectionBranch>
    </section>

    <section class="flex flex-col gap-3">
      <SectionTitle icon="i-lucide-life-buoy" :title="t(`${COPY}.PROBLEMS`)" />
      <SectionBranch>
        <dl class="flex flex-col gap-4 m-0">
          <div
            v-for="problem in problems"
            :key="problem"
            class="flex flex-col gap-1"
          >
            <dt class="font-medium text-body-main text-n-slate-12 text-pretty">
              {{ t(`${COPY}.HELP.${problem}.TITLE`) }}
            </dt>
            <dd class="m-0 text-body-main text-n-slate-11 text-pretty">
              {{ t(`${COPY}.HELP.${problem}.FIX`) }}
            </dd>
          </div>
        </dl>
      </SectionBranch>
    </section>
  </div>
</template>
