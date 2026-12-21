<script setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import Dialog from 'dashboard/components-next/dialog/Dialog.vue';
import { useTrainSection } from '../composables/useTrainSection';
import { MAX_SAVED_REPLIES } from '../constants/limits';
import AgentPageHeader from '../components/AgentPageHeader.vue';
import SavedReplyEditor from '../components/SavedReplyEditor.vue';
import TrainItemList from '../components/TrainItemList.vue';

const PREVIEW_LENGTH = 40;

const { t } = useI18n();
const savedReplies = useTrainSection('saved_replies');
const observations = useTrainSection('observations');

const items = computed(() => savedReplies.draft.value?.items ?? []);
// Switched-off observations are offered too, so their ids stay on the reply.
// null until the section has loaded, so the editor keeps ids it can't check yet.
const observationChoices = computed(() =>
  observations.draft.value
    ? observations.draft.value.items.map(o => ({
        id: o.id,
        title: o.title,
        enabled: o.enabled !== false,
      }))
    : null
);
const observationNames = item =>
  (item.observation_ids ?? [])
    .map(id => (observations.draft.value?.items ?? []).find(o => o.id === id))
    .filter(Boolean)
    .map(o => o.title);

const preview = item => {
  const line = item.text.split('\n')[0];
  return line.length > PREVIEW_LENGTH
    ? `${line.slice(0, PREVIEW_LENGTH).trimEnd()}...`
    : line;
};

const saveItems = next => savedReplies.save({ items: next });

const editing = ref(null);
const openEditor = item => {
  savedReplies.discardError();
  editing.value = { item };
};
const saveReply = async reply => {
  const exists = items.value.some(i => i.id === reply.id);
  const next = exists
    ? items.value.map(i => (i.id === reply.id ? reply : i))
    : [...items.value, reply];
  if (await saveItems(next)) editing.value = null;
};

const toggle = (id, enabled) =>
  saveItems(items.value.map(i => (i.id === id ? { ...i, enabled } : i)));

const deleteDialog = ref(null);
const pendingDelete = ref(null);
const askDelete = item => {
  savedReplies.discardError();
  pendingDelete.value = item;
  deleteDialog.value?.open();
};
const confirmDelete = async () => {
  const id = pendingDelete.value?.id;
  if (await saveItems(items.value.filter(i => i.id !== id))) {
    deleteDialog.value?.close();
  }
};
</script>

<template>
  <div class="flex flex-col gap-6 max-w-3xl">
    <AgentPageHeader :title="t('AI_AGENT.EMPTY.SAVED_REPLIES.TITLE')" />

    <TrainItemList
      v-if="savedReplies.draft.value"
      :editing="editing"
      :items="items"
      :search-keys="['text']"
      icon="i-lucide-message-square-quote"
      :empty-title="t('AI_AGENT.SAVED_REPLIES.EMPTY_TITLE')"
      :empty-body="t('AI_AGENT.SAVED_REPLIES.EMPTY_BODY')"
      :add-label="t('AI_AGENT.SAVED_REPLIES.NEW')"
      :search-label="t('AI_AGENT.SAVED_REPLIES.SEARCH')"
      :no-match-label="t('AI_AGENT.SAVED_REPLIES.NO_MATCH')"
      :item-label="preview"
      :max="MAX_SAVED_REPLIES"
      :is-saving="savedReplies.saving.value"
      @add="openEditor(null)"
      @edit="openEditor"
      @toggle="toggle"
      @delete="askDelete"
    >
      <template #title="{ item }">
        <span class="block font-normal whitespace-pre-line line-clamp-3">
          {{ item.text }}
        </span>
      </template>
      <template #chips="{ item }">
        <span
          v-for="name in observationNames(item)"
          :key="name"
          class="inline-flex items-center gap-1 me-2 text-label-small text-n-slate-11 text-pretty"
        >
          <span class="size-3 i-lucide-eye" aria-hidden="true" />
          {{ name }}
        </span>
      </template>
      <template #editor>
        <SavedReplyEditor
          v-if="editing"
          :item="editing.item"
          :observations="observationChoices"
          :error="savedReplies.error.value"
          :is-saving="savedReplies.saving.value"
          @save="saveReply"
          @close="editing = null"
        />
      </template>
    </TrainItemList>

    <p
      v-if="savedReplies.error.value && !editing && !pendingDelete"
      role="alert"
      class="mb-0 text-body-main text-n-ruby-11 text-pretty"
    >
      {{ savedReplies.error.value }}
    </p>

    <Dialog
      ref="deleteDialog"
      type="alert"
      :title="t('AI_AGENT.SAVED_REPLIES.CONFIRM_DELETE')"
      :confirm-button-label="t('AI_AGENT.TRAIN_LIST.DELETE')"
      :is-loading="savedReplies.saving.value"
      @confirm="confirmDelete"
      @close="pendingDelete = null"
    >
      <p
        v-if="savedReplies.error.value"
        role="alert"
        class="mb-0 text-body-main text-n-ruby-11 text-pretty"
      >
        {{ savedReplies.error.value }}
      </p>
    </Dialog>
  </div>
</template>
