<script setup>
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import Dialog from 'dashboard/components-next/dialog/Dialog.vue';
import Input from 'dashboard/components-next/input/Input.vue';

// Shopify signs in per store, so Connect asks for the store's address first.
defineProps({ isLoading: { type: Boolean, default: false } });
const emit = defineEmits(['confirm']);

const { t } = useI18n();
const dialog = ref(null);
const shop = ref('');

const submit = () => {
  if (shop.value.trim()) emit('confirm', shop.value.trim());
};
defineExpose({ open: () => dialog.value?.open() });
</script>

<template>
  <Dialog
    ref="dialog"
    :title="t('AI_AGENT.CONNECTORS.SHOPIFY_TITLE')"
    :confirm-button-label="t('AI_AGENT_SETTINGS.APPS.CONTINUE')"
    :disable-confirm-button="!shop.trim()"
    :is-loading="isLoading"
    @confirm="submit"
  >
    <Input
      v-model="shop"
      autofocus
      :label="t('AI_AGENT_SETTINGS.APPS.SHOPIFY_STORE')"
      :placeholder="t('AI_AGENT_SETTINGS.APPS.SHOPIFY_STORE_PLACEHOLDER')"
    />
  </Dialog>
</template>
