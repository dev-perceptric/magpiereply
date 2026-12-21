<script setup>
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import Dialog from 'dashboard/components-next/dialog/Dialog.vue';
import Button from 'dashboard/components-next/button/Button.vue';
import TextArea from 'dashboard/components-next/textarea/TextArea.vue';
import { MAX_RELEASE_NOTE } from '../constants/limits';

defineProps({
  isPublishing: { type: Boolean, default: false },
});

const emit = defineEmits(['publish']);
const { t } = useI18n();

const dialog = ref(null);
const note = ref('');

const open = () => {
  note.value = '';
  dialog.value?.open();
};
const close = () => dialog.value?.close();

defineExpose({ open, close });
</script>

<template>
  <Dialog
    ref="dialog"
    :title="t('AI_AGENT.PUBLISH.DIALOG_TITLE')"
    :description="t('AI_AGENT.PUBLISH.DIALOG_BODY')"
    @confirm="emit('publish', note.trim())"
  >
    <div class="flex flex-col gap-2">
      <label
        for="publish-note"
        class="flex items-center gap-1.5 text-label text-n-slate-12"
      >
        <span
          class="i-lucide-pencil-line size-4 text-n-slate-11"
          aria-hidden="true"
        />
        {{ t('AI_AGENT.PUBLISH.NOTE_LABEL') }}
      </label>
      <TextArea
        id="publish-note"
        v-model="note"
        :max-length="MAX_RELEASE_NOTE"
        show-character-count
      />
    </div>
    <template #footer>
      <div class="flex items-center justify-between w-full gap-3">
        <Button
          type="button"
          variant="faded"
          color="slate"
          icon="i-lucide-x"
          :label="t('AI_AGENT.PUBLISH.CANCEL')"
          class="w-full"
          @click="close"
        />
        <Button
          color="teal"
          type="submit"
          icon="i-lucide-rocket"
          :label="t('AI_AGENT.PUBLISH.ACTION')"
          :is-loading="isPublishing"
          class="w-full"
        />
      </div>
    </template>
  </Dialog>
</template>
