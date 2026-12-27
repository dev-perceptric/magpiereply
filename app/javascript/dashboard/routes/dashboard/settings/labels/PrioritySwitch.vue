<script setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useAlert } from 'dashboard/composables';
import { useAccount } from 'dashboard/composables/useAccount';
import Switch from 'dashboard/components-next/switch/Switch.vue';

// Whether Magpie sets the priority of new conversations.
const { t } = useI18n();
const { currentAccount, updateAccount } = useAccount();

const isOn = computed(() =>
  Boolean(currentAccount.value?.settings?.magpie_sets_priority)
);
const isSaving = ref(false);

const save = async on => {
  isSaving.value = true;
  try {
    await updateAccount({ magpie_sets_priority: on });
  } catch {
    useAlert(t('LABEL_MGMT.PRIORITY.ERROR'));
  } finally {
    isSaving.value = false;
  }
};
</script>

<template>
  <div class="flex items-center gap-2 pb-4">
    <Switch
      :model-value="isOn"
      :disabled="isSaving"
      :aria-label="t('LABEL_MGMT.PRIORITY.SWITCH')"
      @update:model-value="save"
    />
    <span class="text-body-main text-n-slate-12">
      {{ t('LABEL_MGMT.PRIORITY.SWITCH') }}
    </span>
  </div>
</template>
