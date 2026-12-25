<script setup>
import { computed, inject } from 'vue';
import { useI18n } from 'vue-i18n';
import AgentPageHeader from '../../components/AgentPageHeader.vue';
import VoiceAction from '../../components/voice/VoiceAction.vue';
import VoiceItems from '../../components/voice/VoiceItems.vue';

const PHONE_NUMBER = /^\+[1-9]\d{6,14}$/;

const { t } = useI18n();
const { draft, options } = inject('voiceAgent');
const fields = computed(() => [
  {
    key: 'name',
    label: t('AI_AGENT.VOICE.TRANSFERS.NAME'),
    icon: 'i-lucide-user-round',
    max: 60,
  },
  {
    key: 'number',
    label: t('AI_AGENT.VOICE.TRANSFERS.NUMBER'),
    hint: t('AI_AGENT.VOICE.NUMBERS.NUMBER_HINT'),
    icon: 'i-lucide-phone',
    max: 16,
    pattern: PHONE_NUMBER,
    placeholder: '+14155550100',
  },
  {
    key: 'when',
    label: t('AI_AGENT.VOICE.PROCEDURES.WHEN'),
    hint: t('AI_AGENT.VOICE.TRANSFERS.WHEN_HINT'),
    icon: 'i-lucide-split',
    max: options.value.max.statement,
    area: true,
  },
]);
</script>

<template>
  <div class="flex flex-col gap-8 max-w-3xl">
    <AgentPageHeader :title="t('AI_AGENT.NAV.TRANSFERS')" />
    <VoiceItems
      v-model="draft.transfers"
      icon="i-lucide-contact"
      :title="t('AI_AGENT.VOICE.TRANSFERS.CONTACTS')"
      :fields="fields"
      detail-key="number"
      :max="options.max.transfers"
      with-id
    />
    <VoiceAction
      v-if="draft.transfers.length"
      v-model="draft.transfer"
      icon="i-lucide-phone-forwarded"
      :title="t('AI_AGENT.VOICE.TRANSFERS.BEHAVIOR')"
      :max-guidance="options.max.guidance"
    />
  </div>
</template>
