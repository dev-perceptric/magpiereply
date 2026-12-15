<script setup>
import { inject } from 'vue';
import { useI18n } from 'vue-i18n';
import ReplayTests from '../components/ReplayTests.vue';
import QuestionTests from '../components/QuestionTests.vue';

const { t } = useI18n();
const { reloadNeeds } = inject('aiAgent');
</script>

<template>
  <div class="flex flex-col gap-6 max-w-3xl">
    <header class="flex items-start justify-between gap-4">
      <div class="flex flex-col gap-1">
        <h1 class="text-heading-1 text-n-slate-12">
          {{ t('AI_AGENT.TESTS.TITLE') }}
        </h1>
        <p class="text-body-para text-n-slate-11">
          {{ t('AI_AGENT.TESTS.DESCRIPTION') }}
        </p>
      </div>
      <router-link
        :to="{ name: 'ai_agent_traces' }"
        class="shrink-0 text-body-main text-n-blue-11 hover:underline"
      >
        {{ t('AI_AGENT.TESTS.SEE_TRACES') }}
      </router-link>
    </header>
    <ReplayTests @finished="reloadNeeds" />
    <QuestionTests @finished="reloadNeeds" />
  </div>
</template>
