<script setup>
import { computed, inject } from 'vue';
import { useI18n } from 'vue-i18n';
import AgentPageHeader from '../../components/AgentPageHeader.vue';
import VoiceItems from '../../components/voice/VoiceItems.vue';

const { t } = useI18n();
const { draft, options } = inject('voiceAgent');
const fields = computed(() => [
  {
    key: 'title',
    label: t('AI_AGENT.VOICE.CONTENT.NAME'),
    icon: 'i-lucide-type',
    max: options.value.max.contentTitle,
  },
  {
    key: 'body',
    label: t('AI_AGENT.VOICE.CONTENT.BODY'),
    hint: t('AI_AGENT.VOICE.CONTENT.BODY_HINT'),
    icon: 'i-lucide-text',
    max: options.value.max.contentBody,
    area: true,
  },
]);
</script>

<template>
  <div class="flex flex-col gap-8 max-w-3xl">
    <AgentPageHeader :title="t('AI_AGENT.NAV.CONTENT')" />
    <VoiceItems
      v-model="draft.content"
      icon="i-lucide-file-text"
      :title="t('AI_AGENT.VOICE.CONTENT.FACTS')"
      :fields="fields"
      detail-key="body"
      :max="options.max.content"
      with-id
    />
  </div>
</template>
