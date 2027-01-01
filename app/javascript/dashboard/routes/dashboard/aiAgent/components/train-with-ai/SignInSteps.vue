<script setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useBranding } from 'shared/composables/useBranding';
import Button from 'dashboard/components-next/button/Button.vue';
import { CHECK_PROMPT } from '../../constants/aiAppTraining';
import ConnectSteps from './ConnectSteps.vue';
import CopyBlock from './CopyBlock.vue';
import NumberedSteps from './NumberedSteps.vue';

// How to connect Claude or Claude Code by signing in. A key is the other way in, folded under the steps.
const props = defineProps({
  app: { type: String, required: true },
  url: { type: String, required: true },
});
const { t } = useI18n();
const { replaceInstallationName } = useBranding();

const COPY = 'AI_AGENT.TRAIN_WITH_AI.CONNECT';
// Each step, and where its words are. Steps that don't depend on the way in share them with the key steps.
const STEPS = {
  claude: {
    OPEN: 'SIGN_IN.OPEN',
    ADDRESS: 'CLAUDE.ADDRESS',
    METHOD: 'SIGN_IN.METHOD',
    ALLOW: 'SIGN_IN.ALLOW',
    TURN_ON: 'CLAUDE.TURN_ON',
    CHECK: 'CLAUDE.CHECK',
  },
  claude_code: {
    COMMAND: 'SIGN_IN.COMMAND',
    LOGIN: 'SIGN_IN.LOGIN',
    ALLOW: 'SIGN_IN.ALLOW',
    VERIFY: 'CLAUDE_CODE.VERIFY',
    CHECK: 'CLAUDE_CODE.CHECK',
  },
};
// Only ALLOW names the installation. In the others, MagpieReply is the connector's name, which the prompts use too.
const steps = computed(() =>
  Object.entries(STEPS[props.app]).map(([key, words]) => {
    const text = t(`${COPY}.${words}`);
    return {
      key,
      text: key === 'ALLOW' ? replaceInstallationName(text) : text,
    };
  })
);

const commands = computed(() => ({
  COMMAND: `claude mcp add --transport http --scope user magpiereply ${props.url}`,
  LOGIN: 'claude mcp login magpiereply',
  VERIFY: 'claude mcp get magpiereply',
}));
const isKeyOpen = ref(false);
</script>

<template>
  <div class="flex flex-col gap-4">
    <NumberedSteps :steps="steps">
      <template #ADDRESS>
        <CopyBlock
          :text="url"
          :label="replaceInstallationName(t(`${COPY}.ADDRESS_LABEL`))"
          :copy-label="t('AI_AGENT.MCP.COPY.ADDRESS')"
        />
      </template>
      <template v-for="(command, key) in commands" :key="key" #[key]>
        <CopyBlock
          :text="command"
          :label="t(`${COPY}.COMMAND_LABEL`)"
          :copy-label="t(`${COPY}.COPY_COMMAND`)"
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
    <div class="flex flex-col items-start gap-1">
      <Button
        size="sm"
        variant="ghost"
        color="slate"
        icon="i-lucide-key-round"
        :label="t(`${COPY}.SIGN_IN.USE_KEY`)"
        :aria-expanded="isKeyOpen"
        @click="isKeyOpen = !isKeyOpen"
      />
      <p class="m-0 text-body-main text-n-slate-11 text-pretty">
        {{ t(`${COPY}.SIGN_IN.USE_KEY_NOTE`) }}
      </p>
    </div>
    <ConnectSteps v-if="isKeyOpen" :app="app" is-address-above />
  </div>
</template>
