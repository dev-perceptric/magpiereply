<script setup>
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useAlert } from 'dashboard/composables';
import { useAccount } from 'dashboard/composables/useAccount';
import aiAgentAPI from 'dashboard/api/aiAgent';
import Button from 'dashboard/components-next/button/Button.vue';
import Dialog from 'dashboard/components-next/dialog/Dialog.vue';
import Switch from 'dashboard/components-next/switch/Switch.vue';
import FieldLabel from './FieldLabel.vue';
import SectionTitle from './SectionTitle.vue';

// Whether Magpie remembers customers between chats. Turning it on asks first, because it's a new use of their data.
const { t } = useI18n();
const { currentAccount, updateAccount } = useAccount();

const isOn = computed(() =>
  Boolean(currentAccount.value?.settings?.magpie_remembers_customers)
);
const isSaving = ref(false);
const kept = ref(0);
const turnOnDialog = ref(null);
const clearDialog = ref(null);

const countKept = async () => {
  try {
    kept.value = (await aiAgentAPI.memories()).data.count;
  } catch {
    // Only the clear button needs it.
    kept.value = 0;
  }
};

const run = async action => {
  isSaving.value = true;
  try {
    await action();
  } catch {
    useAlert(t('AI_AGENT.TRAIN.ERROR'));
  } finally {
    isSaving.value = false;
  }
};

const save = on =>
  run(async () => {
    await updateAccount({ magpie_remembers_customers: on });
    turnOnDialog.value?.close();
    await countKept();
  });
const change = on => (on ? turnOnDialog.value.open() : save(false));
const clear = () =>
  run(async () => {
    await aiAgentAPI.clearMemories();
    kept.value = 0;
    clearDialog.value?.close();
  });

onMounted(countKept);
</script>

<template>
  <section class="flex flex-col gap-3">
    <SectionTitle
      icon="i-lucide-brain"
      :title="t('AI_AGENT.DATA.MEMORY.TITLE')"
    />
    <div class="flex flex-wrap items-center gap-2 min-h-8">
      <Switch
        color="teal"
        :model-value="isOn"
        :disabled="isSaving"
        :aria-label="t('AI_AGENT.DATA.MEMORY.SWITCH')"
        data-test="memory-switch"
        @update:model-value="change"
      />
      <FieldLabel
        class="!mb-0"
        :label="t('AI_AGENT.DATA.MEMORY.SWITCH')"
        :hint="t('AI_AGENT.DATA.MEMORY.HINT')"
      />
      <Button
        v-if="kept"
        ghost
        ruby
        sm
        class="ms-auto"
        icon="i-lucide-trash-2"
        :label="t('AI_AGENT.DATA.MEMORY.CLEAR', { count: kept }, kept)"
        data-test="memory-clear"
        @click="clearDialog.open()"
      />
    </div>

    <Dialog
      ref="turnOnDialog"
      :title="t('AI_AGENT.DATA.MEMORY.TURN_ON_TITLE')"
      :description="t('AI_AGENT.DATA.MEMORY.TURN_ON_TEXT')"
      :confirm-button-label="t('AI_AGENT.DATA.MEMORY.TURN_ON')"
      :is-loading="isSaving"
      @confirm="save(true)"
    />
    <Dialog
      ref="clearDialog"
      type="alert"
      :title="t('AI_AGENT.DATA.MEMORY.CLEAR_TITLE', { count: kept }, kept)"
      :confirm-button-label="t('AI_AGENT.DATA.MEMORY.CLEAR_CONFIRM')"
      :is-loading="isSaving"
      @confirm="clear"
    />
  </section>
</template>
