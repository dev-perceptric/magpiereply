<script setup>
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import { ORIGIN_ICONS } from '../constants/drafting';
import AiRequestDialog from './AiRequestDialog.vue';
import ConversationsSwitch from './ConversationsSwitch.vue';

// Drafts one Train page from the team's content, with optional notes.
const props = defineProps({
  section: { type: String, required: true },
});
const emit = defineEmits(['close']);
const { t } = useI18n();

const includeConversations = ref(false);
const draft = instructions =>
  aiAgentAPI.draftWithAi(props.section, {
    instructions,
    includeConversations: includeConversations.value,
  });
</script>

<template>
  <AiRequestDialog
    :title="t('AI_AGENT.DRAFT_WITH_AI.TITLE')"
    :label="t('AI_AGENT.DRAFT_WITH_AI.NOTES')"
    :submit-label="t('AI_AGENT.DRAFT_WITH_AI.DRAFT')"
    :submit-icon="ORIGIN_ICONS.draft"
    :waiting-text="t('AI_AGENT.DRAFT_WITH_AI.WORKING')"
    :send="draft"
    @close="emit('close')"
  >
    <template #options>
      <ConversationsSwitch v-model="includeConversations" />
    </template>
  </AiRequestDialog>
</template>
