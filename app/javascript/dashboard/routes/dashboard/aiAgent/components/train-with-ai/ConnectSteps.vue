<script setup>
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import { CHECK_PROMPT } from '../../constants/aiAppTraining';
import McpAccessCard from '../McpAccessCard.vue';
import CopyBlock from './CopyBlock.vue';
import NumberedSteps from './NumberedSteps.vue';

// How to connect Claude or Claude Code, from making the key to seeing it work.
const props = defineProps({
  app: { type: String, required: true },
});
const { t } = useI18n();

const STEPS = {
  claude: ['KEY', 'OPEN', 'ADDRESS', 'SIGN_IN', 'TURN_ON', 'CHECK'],
  claude_code: ['KEY', 'COMMAND', 'VERIFY', 'CHECK'],
};
const steps = computed(() =>
  STEPS[props.app].map(key => ({
    key,
    text: t(`AI_AGENT.TRAIN_WITH_AI.CONNECT.${props.app.toUpperCase()}.${key}`),
  }))
);

const address = ref('');
const command = computed(
  () =>
    `claude mcp add --transport http --scope user magpiereply ${address.value} --header "Authorization: Bearer YOUR_KEY"`
);
const VERIFY_COMMAND = 'claude mcp get magpiereply';

onMounted(async () => {
  try {
    const { data } = await aiAgentAPI.mcpKeys();
    address.value = data.url ?? '';
  } catch {
    // The key box shows the address too, once a key is made.
    address.value = '';
  }
});
</script>

<template>
  <NumberedSteps :steps="steps">
    <template #KEY><McpAccessCard /></template>
    <template v-if="address" #ADDRESS>
      <CopyBlock
        :text="address"
        :label="t('AI_AGENT.TRAIN_WITH_AI.CONNECT.ADDRESS_LABEL')"
        :copy-label="t('AI_AGENT.MCP.COPY.ADDRESS')"
      />
    </template>
    <template v-if="address" #COMMAND>
      <CopyBlock
        :text="command"
        :label="t('AI_AGENT.TRAIN_WITH_AI.CONNECT.COMMAND_LABEL')"
        :copy-label="t('AI_AGENT.TRAIN_WITH_AI.CONNECT.COPY_COMMAND')"
      />
    </template>
    <template #VERIFY>
      <CopyBlock
        :text="VERIFY_COMMAND"
        :label="t('AI_AGENT.TRAIN_WITH_AI.CONNECT.COMMAND_LABEL')"
        :copy-label="t('AI_AGENT.TRAIN_WITH_AI.CONNECT.COPY_COMMAND')"
      />
    </template>
    <template #CHECK>
      <CopyBlock
        :text="CHECK_PROMPT"
        :label="t('AI_AGENT.TRAIN_WITH_AI.PROMPT')"
        :copy-label="t('AI_AGENT.TRAIN_WITH_AI.COPY_PROMPT')"
      />
    </template>
  </NumberedSteps>
</template>
