<script setup>
import { useI18n } from 'vue-i18n';
import { AGENT_MODELS } from '../constants/agentSettings';

const { t } = useI18n();
</script>

<template>
  <div class="flex flex-col gap-3">
    <p class="mb-0 text-body-main text-n-slate-11 text-pretty">
      {{ t('AI_AGENT.AGENT.MODELS.NOTE') }}
    </p>
    <ul
      data-test="agent-models"
      class="flex flex-col p-0 m-0 list-none rounded-lg bg-n-solid-1 outline outline-1 outline-n-weak divide-y divide-n-weak"
    >
      <li
        v-for="item in AGENT_MODELS"
        :key="item.job"
        class="flex items-center justify-between gap-3 p-3"
      >
        <span class="text-body-main text-n-slate-12 text-pretty">
          {{ t(`AI_AGENT.AGENT.MODELS.JOBS.${item.job}`) }}
        </span>
        <span class="text-body-main text-n-slate-11 text-pretty">{{
          item.model
        }}</span>
      </li>
    </ul>
  </div>
</template>
