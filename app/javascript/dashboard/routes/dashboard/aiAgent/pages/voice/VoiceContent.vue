<script setup>
import { computed, inject } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import Button from 'dashboard/components-next/button/Button.vue';
import Switch from 'dashboard/components-next/switch/Switch.vue';
import AgentPageHeader from '../../components/AgentPageHeader.vue';
import FieldLabel from '../../components/FieldLabel.vue';
import SectionTitle from '../../components/SectionTitle.vue';
import VoiceItems from '../../components/voice/VoiceItems.vue';

const { t } = useI18n();
const router = useRouter();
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
    <section class="flex flex-col gap-3">
      <SectionTitle
        icon="i-lucide-message-circle-question"
        :title="t('AI_AGENT.VOICE.CONTENT.SHARED')"
      >
        <Button
          :label="t('AI_AGENT.VOICE.CONTENT.OPEN_ANSWERS')"
          icon="i-lucide-arrow-up-right"
          variant="ghost"
          color="slate"
          size="sm"
          class="ms-auto"
          @click="router.push({ name: 'ai_agent_answers' })"
        />
      </SectionTitle>
      <div class="flex items-center justify-between gap-4">
        <FieldLabel
          class="!mb-0"
          :label="t('AI_AGENT.VOICE.CONTENT.SHARED_SWITCH')"
          :hint="t('AI_AGENT.VOICE.CONTENT.SHARED_HINT')"
        />
        <Switch
          v-model="draft.shared_answers"
          color="teal"
          :aria-label="t('AI_AGENT.VOICE.CONTENT.SHARED_SWITCH')"
        />
      </div>
    </section>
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
