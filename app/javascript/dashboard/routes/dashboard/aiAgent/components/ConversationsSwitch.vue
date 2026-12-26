<script setup>
import { useI18n } from 'vue-i18n';
import Switch from 'dashboard/components-next/switch/Switch.vue';
import FieldLabel from './FieldLabel.vue';

// Whether Magpie may read past conversations for its drafts. Off until someone turns it on.
defineProps({
  disabled: { type: Boolean, default: false },
});
const isOn = defineModel({ type: Boolean, default: false });
const { t } = useI18n();
</script>

<template>
  <div class="flex items-center gap-2">
    <Switch
      v-model="isOn"
      color="teal"
      :aria-label="t('AI_AGENT.DRAFTING.CONVERSATIONS')"
      :disabled="disabled"
      data-test="read-conversations"
    />
    <FieldLabel
      class="!mb-0"
      :label="t('AI_AGENT.DRAFTING.CONVERSATIONS')"
      :hint="t('AI_AGENT.DRAFTING.CONVERSATIONS_HELP')"
    />
  </div>
</template>
