<script setup>
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import Dialog from 'dashboard/components-next/dialog/Dialog.vue';
import Input from 'dashboard/components-next/input/Input.vue';

// For an app that needs a key from its own settings, such as Cal.com, or the address of the team's status page.
defineProps({
  app: { type: Object, default: null },
  isLoading: { type: Boolean, default: false },
});
const emit = defineEmits(['confirm']);

const { t } = useI18n();
const dialog = ref(null);
const key = ref('');

const submit = () => {
  if (key.value.trim()) emit('confirm', key.value.trim());
};
const open = () => {
  key.value = '';
  dialog.value?.open();
};
defineExpose({ open, close: () => dialog.value?.close() });
</script>

<template>
  <Dialog
    ref="dialog"
    :title="t('AI_AGENT.CONNECTORS.CONNECT', { name: app?.name })"
    :confirm-button-label="t('AI_AGENT_SETTINGS.APPS.CONNECT')"
    :disable-confirm-button="!key.trim()"
    :is-loading="isLoading"
    @confirm="submit"
  >
    <Input
      v-if="app?.needs_address"
      v-model="key"
      autofocus
      placeholder="status.example.com"
      :label="t('AI_AGENT.CONNECTORS.APP_ADDRESS')"
    />
    <Input
      v-else
      v-model="key"
      autofocus
      type="password"
      autocomplete="new-password"
      :label="t('AI_AGENT.CONNECTORS.APP_KEY', { name: app?.name })"
    />
  </Dialog>
</template>
