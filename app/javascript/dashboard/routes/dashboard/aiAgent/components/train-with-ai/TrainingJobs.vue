<script setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { jobsFor, promptFor } from '../../constants/aiAppTraining';
import { PAGE_ORDER } from '../../constants/navigation';
import CopyBlock from './CopyBlock.vue';

// The training jobs in order. One opens at a time: why it matters, what to have ready, the prompt and what to check.
const props = defineProps({
  app: { type: String, required: true },
  // The job to open first, such as the one for the page someone came from.
  initial: { type: String, default: '' },
});
const done = defineModel('done', { type: Array, default: () => [] });
const { t } = useI18n();

const jobs = computed(() => jobsFor(props.app));
const firstOpen = () =>
  jobs.value.find(job => job.key === props.initial)?.key ??
  jobs.value.find(job => !done.value.includes(job.key))?.key ??
  '';
const opened = ref(firstOpen());
const toggle = key => {
  opened.value = opened.value === key ? '' : key;
};

const words = (job, part) =>
  t(`AI_AGENT.TRAIN_WITH_AI.JOBS.${job.key.toUpperCase()}.${part}`);
const pageOf = job => PAGE_ORDER.find(page => page.name === job.routes[0]);
const isDone = job => done.value.includes(job.key);
const markDone = job => {
  done.value = isDone(job)
    ? done.value.filter(key => key !== job.key)
    : [...done.value, job.key];
};
</script>

<template>
  <ol
    class="flex flex-col p-0 m-0 list-none divide-y reset-base divide-n-weak"
    data-test="jobs"
  >
    <li v-for="(job, index) in jobs" :key="job.key" class="flex flex-col">
      <button
        type="button"
        :aria-expanded="opened === job.key"
        :aria-controls="`training-job-${job.key}`"
        class="flex items-center w-full gap-3 px-2 py-3 rounded-md text-start transition-colors duration-150 hover:bg-n-alpha-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-n-teal-9"
        @click="toggle(job.key)"
      >
        <span
          :class="
            isDone(job) ? 'i-lucide-circle-check text-n-teal-9' : job.icon
          "
          class="size-5 shrink-0 text-n-slate-11"
          aria-hidden="true"
        />
        <span class="flex flex-col flex-1 min-w-0 gap-0.5">
          <span class="font-medium text-body-main text-n-slate-12">
            {{ index + 1 }}. {{ words(job, 'TITLE') }}
            <span v-if="isDone(job)" class="sr-only">
              {{ t('AI_AGENT.GET_STARTED_PAGE.DONE') }}
            </span>
          </span>
          <span class="text-body-main text-n-slate-11 text-pretty">
            {{ words(job, 'WHY') }}
          </span>
        </span>
        <span
          :class="opened === job.key ? 'rotate-180' : ''"
          class="i-lucide-chevron-down size-4 shrink-0 text-n-slate-10 transition-transform duration-150"
          aria-hidden="true"
        />
      </button>
      <div
        v-if="opened === job.key"
        :id="`training-job-${job.key}`"
        class="flex flex-col gap-4 pt-1 pb-5 ps-10 pe-2 animate-fade-in"
      >
        <div class="flex flex-col gap-1">
          <h4 class="m-0 font-medium text-body-main text-n-slate-12">
            {{ t('AI_AGENT.TRAIN_WITH_AI.HAVE_READY') }}
          </h4>
          <p class="m-0 text-body-main text-n-slate-11 text-pretty">
            {{ words(job, 'READY') }}
          </p>
        </div>
        <CopyBlock
          :text="promptFor(job, app)"
          :label="t('AI_AGENT.TRAIN_WITH_AI.PROMPT')"
          :copy-label="t('AI_AGENT.TRAIN_WITH_AI.COPY_PROMPT')"
        />
        <div class="flex flex-col gap-1">
          <h4 class="m-0 font-medium text-body-main text-n-slate-12">
            {{ t('AI_AGENT.TRAIN_WITH_AI.BEFORE_KEEP') }}
          </h4>
          <p class="m-0 text-body-main text-n-slate-11 text-pretty">
            {{ words(job, 'CHECK') }}
          </p>
        </div>
        <div class="flex flex-wrap items-center gap-4">
          <label
            class="flex items-center gap-2 cursor-pointer text-body-main text-n-slate-12"
          >
            <input
              type="checkbox"
              class="m-0 accent-n-teal-9"
              :checked="isDone(job)"
              @change="markDone(job)"
            />
            {{ t('AI_AGENT.TRAIN_WITH_AI.MARK_DONE') }}
          </label>
          <router-link
            v-if="pageOf(job)"
            :to="{ name: pageOf(job).name }"
            class="flex items-center gap-1.5 text-body-main text-n-teal-11 hover:underline"
          >
            <span :class="pageOf(job).icon" class="size-4" aria-hidden="true" />
            {{
              t('AI_AGENT.TRAIN_WITH_AI.OPEN_PAGE', {
                page: t(`AI_AGENT.NAV.${pageOf(job).key}`),
              })
            }}
          </router-link>
        </div>
      </div>
    </li>
  </ol>
</template>
