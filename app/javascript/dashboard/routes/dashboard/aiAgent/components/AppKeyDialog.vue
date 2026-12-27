<script setup>
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import Dialog from 'dashboard/components-next/dialog/Dialog.vue';
import Input from 'dashboard/components-next/input/Input.vue';

// For an app that signs in with a key from its own settings, such as Cal.com.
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
      v-model="key"
      autofocus
      type="password"
      autocomplete="new-password"
      :label="t('AI_AGENT.CONNECTORS.APP_KEY', { name: app?.name })"
    />
  </Dialog>
</template>
