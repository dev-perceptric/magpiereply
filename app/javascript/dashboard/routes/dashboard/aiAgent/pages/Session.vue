<script setup>
import { useI18n } from 'vue-i18n';
import AgentPageHeader from '../components/AgentPageHeader.vue';

const { t } = useI18n();
</script>

<template>
  <div class="flex flex-col gap-6 max-w-4xl">
    <router-link
      :to="{ name: 'ai_agent_sessions' }"
      class="flex items-center gap-1 text-body-main text-n-slate-11 hover:text-n-slate-12 w-fit"
    >
      <span class="i-lucide-chevron-left size-4" aria-hidden="true" />
      {{ t('AI_AGENT.SESSIONS.BACK') }}
    </router-link>
    <AgentPageHeader :title="t('AI_AGENT.SESSIONS.TITLE')" />
  </div>
</template>
