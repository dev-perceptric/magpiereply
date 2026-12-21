<script setup>
import { inject } from 'vue';
import { useI18n } from 'vue-i18n';
import ReplayTests from '../components/ReplayTests.vue';
import QuestionTests from '../components/QuestionTests.vue';
import AgentPageHeader from '../components/AgentPageHeader.vue';

const { t } = useI18n();
const { reloadNeeds } = inject('aiAgent');
</script>

<template>
  <div class="flex flex-col gap-6 max-w-3xl">
    <AgentPageHeader :title="t('AI_AGENT.TESTS.TITLE')">
      <template #actions>
        <router-link
          :to="{ name: 'ai_agent_sessions' }"
          class="flex items-center gap-1.5 shrink-0 text-body-main text-n-teal-11 hover:underline text-pretty"
        >
          <span class="i-lucide-activity size-4" aria-hidden="true" />
          {{ t('AI_AGENT.TESTS.SEE_SESSIONS') }}
        </router-link>
      </template>
    </AgentPageHeader>
    <ReplayTests @finished="reloadNeeds" />
    <QuestionTests @finished="reloadNeeds" />
  </div>
</template>
