<script setup>
import { useI18n } from 'vue-i18n';
import KnowledgeSources from '../components/KnowledgeSources.vue';
import AppConnections from '../components/AppConnections.vue';

const { t } = useI18n();
</script>

<template>
  <div class="flex flex-col gap-8 max-w-3xl">
    <header class="flex flex-col gap-1">
      <h1 class="text-heading-1 text-n-slate-12">
        {{ t('AI_AGENT.KNOWLEDGE.TITLE') }}
      </h1>
      <p class="text-body-para text-n-slate-11">
        {{ t('AI_AGENT.KNOWLEDGE.DESCRIPTION') }}
      </p>
    </header>
    <KnowledgeSources />
    <section class="flex flex-col gap-3">
      <h2 class="text-heading-2 text-n-slate-12">
        {{ t('AI_AGENT.KNOWLEDGE.APPS_TITLE') }}
      </h2>
      <AppConnections />
    </section>
  </div>
</template>
