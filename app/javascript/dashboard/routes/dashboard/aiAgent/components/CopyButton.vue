<script setup>
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { copyTextToClipboard } from 'shared/helpers/clipboard';
import Button from 'dashboard/components-next/button/Button.vue';

// Copies `text`, then says so for a moment.
const props = defineProps({
  text: { type: String, required: true },
  label: { type: String, required: true },
  color: { type: String, default: 'slate' },
  variant: { type: String, default: 'outline' },
});
const { t } = useI18n();

const COPIED_MS = 2000;
const isCopied = ref(false);
const copy = async () => {
  await copyTextToClipboard(props.text);
  isCopied.value = true;
  setTimeout(() => {
    isCopied.value = false;
  }, COPIED_MS);
};
</script>

<template>
  <Button
    size="sm"
    :variant="variant"
    :color="color"
    :icon="isCopied ? 'i-lucide-check' : 'i-lucide-copy'"
    :label="isCopied ? t('AI_AGENT.MCP.COPIED') : label"
    class="shrink-0"
    @click="copy"
  />
</template>
