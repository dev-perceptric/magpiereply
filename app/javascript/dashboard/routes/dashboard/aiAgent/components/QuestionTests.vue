<script setup>
import { computed, inject, ref, onMounted, onBeforeUnmount, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useAlert } from 'dashboard/composables';
import aiAgentAPI from 'dashboard/api/aiAgent';

import Button from 'dashboard/components-next/button/Button.vue';
import Input from 'dashboard/components-next/input/Input.vue';
import Label from 'dashboard/components-next/label/Label.vue';
import TextArea from 'dashboard/components-next/textarea/TextArea.vue';
import { MAX_QUESTION, MAX_EXPECTED } from '../constants/limits';
import SectionTitle from './SectionTitle.vue';

const emit = defineEmits(['finished']);
const { trainChanged } = inject('aiAgent', {});

const POLL_MS = 5000;
const VERDICT_COLORS = { same: 'teal', fine: 'blue', wrong: 'ruby' };
const VERDICT_ORDER = { wrong: 0, fine: 1, same: 2 };
const { t } = useI18n();

const questions = ref([]);
const runs = ref([]);
const cases = ref([]);
const question = ref('');
const expected = ref('');
const isAdding = ref(false);
const isStarting = ref(false);
let timer = null;
let casesRunId = null;

const errorMessage = error =>
  error?.response?.data?.error || t('AI_AGENT.GENERIC_ERROR');

const isRunning = computed(() => runs.value.some(r => r.status === 'running'));
const latest = computed(() => runs.value[0] ?? null);
const canAdd = computed(
  () =>
    question.value.trim() &&
    expected.value.trim() &&
    question.value.length <= MAX_QUESTION &&
    expected.value.length <= MAX_EXPECTED
);
const runLabel = computed(() =>
  isRunning.value
    ? t('AI_AGENT.TESTS.QUESTIONS.RUNNING')
    : t('AI_AGENT.TESTS.QUESTIONS.RUN', { n: questions.value.length })
);
const sortedCases = computed(() =>
  [...cases.value].sort(
    (a, b) => VERDICT_ORDER[a.verdict] - VERDICT_ORDER[b.verdict]
  )
);

const stopPolling = () => {
  clearTimeout(timer);
  timer = null;
};

const loadCases = async run => {
  if (run?.status !== 'done' || !run.cases || casesRunId === run.id) return;
  const { data } = await aiAgentAPI.testCases(run.id);
  cases.value = data.cases;
  casesRunId = run.id;
};

const loadRuns = async () => {
  stopPolling();
  const wasRunning = isRunning.value;
  try {
    const { data } = await aiAgentAPI.tests();
    runs.value = data.tests.filter(test => test.kind === 'questions');
    await loadCases(latest.value);
  } catch (error) {
    useAlert(errorMessage(error));
    return;
  }
  if (isRunning.value) timer = setTimeout(loadRuns, POLL_MS);
  if (wasRunning && !isRunning.value) emit('finished');
};

const loadQuestions = async () => {
  try {
    const { data } = await aiAgentAPI.questions();
    questions.value = data.questions;
  } catch (error) {
    useAlert(errorMessage(error));
  }
};

const add = async () => {
  if (!canAdd.value) return;
  isAdding.value = true;
  try {
    await aiAgentAPI.addQuestion({
      question: question.value.trim(),
      expected: expected.value.trim(),
    });
    question.value = '';
    expected.value = '';
    await loadQuestions();
  } catch (error) {
    useAlert(errorMessage(error));
  } finally {
    isAdding.value = false;
  }
};

const remove = async item => {
  try {
    await aiAgentAPI.removeQuestion(item.id);
  } catch (error) {
    useAlert(errorMessage(error));
  }
  await loadQuestions();
};

const run = async () => {
  isStarting.value = true;
  try {
    await aiAgentAPI.runQuestions();
    await loadRuns();
  } catch (error) {
    useAlert(errorMessage(error));
  } finally {
    isStarting.value = false;
  }
};

onMounted(() => {
  loadQuestions();
  loadRuns();
});
// Keeping an AI draft can add a question while this page is open.
watch(() => trainChanged?.value, loadQuestions);
onBeforeUnmount(stopPolling);
</script>

<template>
  <section
    class="flex flex-col gap-4 p-4 outline outline-1 -outline-offset-1 outline-n-weak rounded-xl"
  >
    <div class="flex items-start justify-between gap-3">
      <div class="flex flex-col gap-1 min-w-0">
        <SectionTitle
          icon="i-lucide-message-circle-question"
          :title="t('AI_AGENT.TESTS.QUESTIONS.TITLE')"
        />
      </div>
      <Button
        color="teal"
        :label="runLabel"
        :is-loading="isStarting"
        :disabled="isRunning || !questions.length"
        sm
        class="shrink-0"
        @click="run"
      />
    </div>

    <form class="flex flex-col gap-3" @submit.prevent="add">
      <Input
        v-model="question"
        :label="t('AI_AGENT.TESTS.QUESTIONS.QUESTION')"
        :maxlength="MAX_QUESTION"
      />
      <TextArea
        v-model="expected"
        auto-height
        show-character-count
        :label="t('AI_AGENT.TESTS.QUESTIONS.EXPECTED')"
        :max-length="MAX_EXPECTED"
      />
      <div>
        <Button
          color="teal"
          type="submit"
          :label="t('AI_AGENT.TESTS.QUESTIONS.ADD')"
          :is-loading="isAdding"
          :disabled="!canAdd"
          sm
        />
      </div>
    </form>

    <ul v-if="questions.length" class="reset-base list-none flex flex-col">
      <li
        v-for="item in questions"
        :key="item.id"
        class="flex items-start justify-between gap-3 py-2 border-t border-n-weak"
      >
        <div class="flex flex-col gap-1 min-w-0">
          <span class="text-body-main text-n-slate-12 break-words text-pretty">
            {{ item.question }}
          </span>
          <span class="text-body-main text-n-slate-11 break-words text-pretty">
            {{ item.expected }}
          </span>
        </div>
        <Button
          color="teal"
          :label="t('AI_AGENT.TESTS.QUESTIONS.DELETE')"
          :aria-label="
            t('AI_AGENT.TESTS.QUESTIONS.DELETE_LABEL', {
              question: item.question,
            })
          "
          ruby
          xs
          ghost
          class="shrink-0"
          @click="remove(item)"
        />
      </li>
    </ul>

    <div v-if="latest" class="flex flex-col gap-3 pt-3 border-t border-n-weak">
      <div class="flex items-center gap-3">
        <span class="flex-1 text-body-main text-n-slate-12 text-pretty">
          {{ t('AI_AGENT.TESTS.QUESTIONS.LATEST') }}
        </span>
        <Label
          v-if="latest.status === 'done'"
          :label="
            t('AI_AGENT.TESTS.QUESTIONS.RESULT', {
              passed: latest.passed,
              cases: latest.cases,
            })
          "
          :color="latest.passed === latest.cases ? 'teal' : 'amber'"
          compact
        />
        <Label
          v-else-if="latest.status === 'failed'"
          :label="t('AI_AGENT.TESTS.QUESTIONS.FAILED')"
          color="ruby"
          compact
        />
        <Label
          v-else
          :label="t('AI_AGENT.TESTS.QUESTIONS.RUNNING')"
          color="teal"
          compact
        />
      </div>
      <p
        v-if="latest.status === 'failed' && latest.error"
        class="mb-0 text-body-main text-n-ruby-11 text-pretty"
      >
        {{ latest.error }}
      </p>
      <ul
        v-if="latest.status === 'done'"
        class="reset-base list-none flex flex-col gap-3"
      >
        <li
          v-for="(item, index) in sortedCases"
          :key="index"
          class="flex flex-col gap-1 p-3 rounded-lg bg-n-alpha-1"
        >
          <div class="flex items-center gap-2">
            <Label
              :label="t(`AI_AGENT.TESTS.QUESTIONS.VERDICT.${item.verdict}`)"
              :color="VERDICT_COLORS[item.verdict]"
              compact
            />
            <span class="text-body-main text-n-slate-11 text-pretty">{{
              item.reason
            }}</span>
          </div>
          <span class="text-body-main text-n-slate-12 break-words text-pretty">
            {{ item.question }}
          </span>
          <span class="text-body-main text-n-slate-11 break-words text-pretty">
            {{ item.reference }}
          </span>
          <span class="text-body-main text-n-slate-12 break-words text-pretty">
            <strong>{{ t('AI_AGENT.TESTS.QUESTIONS.MAGPIE_SAID') }}:</strong>
            {{ item.candidate }}
          </span>
        </li>
      </ul>
    </div>
  </section>
</template>
