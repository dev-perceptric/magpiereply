<script setup>
import { useI18n } from 'vue-i18n';
import AgentPageHeader from '../components/AgentPageHeader.vue';

const { t } = useI18n();
</script>

<template>
  <div class="flex flex-col gap-6 max-w-3xl">
    <AgentPageHeader :title="t('AI_AGENT.EMPTY.AGENT.TITLE')" />
  </div>
</template>
