<script setup>
import { computed, inject } from 'vue';
import { useI18n } from 'vue-i18n';
import AgentPageHeader from '../../components/AgentPageHeader.vue';
import VoiceItems from '../../components/voice/VoiceItems.vue';

const { t } = useI18n();
const { draft, options } = inject('voiceAgent');
const max = computed(() => options.value.max);

const name = limit => ({
  key: 'name',
  label: t('AI_AGENT.VOICE.PROCEDURES.NAME'),
  icon: 'i-lucide-type',
  max: limit,
});
const when = limit => ({
  key: 'when',
  label: t('AI_AGENT.VOICE.PROCEDURES.WHEN'),
  hint: t('AI_AGENT.VOICE.PROCEDURES.WHEN_HINT'),
  icon: 'i-lucide-split',
  max: limit,
  area: true,
});
const procedureFields = computed(() => [
  name(max.value.procedureName),
  when(max.value.procedureWhen),
  {
    key: 'steps',
    label: t('AI_AGENT.VOICE.PROCEDURES.STEPS'),
    hint: t('AI_AGENT.VOICE.PROCEDURES.STEPS_HINT'),
    icon: 'i-lucide-list-ordered',
    max: max.value.procedureSteps,
    area: true,
  },
]);
const statementFields = computed(() => [
  name(60),
  when(max.value.statement),
  {
    key: 'text',
    label: t('AI_AGENT.VOICE.PROCEDURES.STATEMENT'),
    hint: t('AI_AGENT.VOICE.PROCEDURES.STATEMENT_HINT'),
    icon: 'i-lucide-quote',
    max: max.value.statement,
    area: true,
  },
]);
</script>

<template>
  <div class="flex flex-col gap-8 max-w-3xl">
    <AgentPageHeader :title="t('AI_AGENT.NAV.PROCEDURES')" />
    <VoiceItems
      v-model="draft.procedures"
      icon="i-lucide-list-checks"
      :title="t('AI_AGENT.VOICE.PROCEDURES.STEP_BY_STEP')"
      :fields="procedureFields"
      detail-key="when"
      :max="max.procedures"
      with-id
      with-switch
    />
    <VoiceItems
      v-model="draft.statements"
      icon="i-lucide-badge-check"
      :title="t('AI_AGENT.VOICE.PROCEDURES.REQUIRED')"
      :fields="statementFields"
      detail-key="when"
      :max="max.statements"
    />
  </div>
</template>
