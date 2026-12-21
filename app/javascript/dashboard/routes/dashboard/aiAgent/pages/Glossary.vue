<script setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import Dialog from 'dashboard/components-next/dialog/Dialog.vue';
import { useTrainSection } from '../composables/useTrainSection';
import { MAX_TERMS } from '../constants/limits';
import AgentPageHeader from '../components/AgentPageHeader.vue';
import GlossaryEditor from '../components/GlossaryEditor.vue';
import TrainItemList from '../components/TrainItemList.vue';

const { t } = useI18n();
const glossary = useTrainSection('glossary');

const items = computed(() => glossary.draft.value?.items ?? []);

const saveItems = next => glossary.save({ items: next });

const editing = ref(null);
const openEditor = item => {
  glossary.discardError();
  editing.value = { item };
};
const saveTerm = async entry => {
  const exists = items.value.some(i => i.id === entry.id);
  const next = exists
    ? items.value.map(i => (i.id === entry.id ? entry : i))
    : [...items.value, entry];
  if (await saveItems(next)) editing.value = null;
};

const toggle = (id, enabled) =>
  saveItems(items.value.map(i => (i.id === id ? { ...i, enabled } : i)));

const deleteDialog = ref(null);
const pendingDelete = ref(null);
const askDelete = item => {
  glossary.discardError();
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
    <AgentPageHeader :title="t('AI_AGENT.EMPTY.GLOSSARY.TITLE')" />

    <TrainItemList
      v-if="glossary.draft.value"
      :editing="editing"
      :items="items"
      :search-keys="['term', 'meaning', 'synonyms']"
      icon="i-lucide-book-open"
      item-label-key="term"
      :empty-title="t('AI_AGENT.GLOSSARY.EMPTY_TITLE')"
      :empty-body="t('AI_AGENT.GLOSSARY.EMPTY_BODY')"
      :add-label="t('AI_AGENT.GLOSSARY.NEW')"
      :search-label="t('AI_AGENT.GLOSSARY.SEARCH')"
      :no-match-label="t('AI_AGENT.GLOSSARY.NO_MATCH')"
      :max="MAX_TERMS"
      :is-saving="glossary.saving.value"
      @add="openEditor(null)"
      @edit="openEditor"
      @toggle="toggle"
      @delete="askDelete"
    >
      <template #title="{ item }">{{ item.term }}</template>
      <template #body="{ item }">{{ item.meaning }}</template>
      <template #chips="{ item }">
        <span
          v-for="word in item.synonyms"
          :key="word"
          class="inline-flex items-center me-2 px-2 py-0.5 text-label-small rounded-full bg-n-alpha-2 text-n-slate-11 text-pretty"
        >
          {{ word }}
        </span>
      </template>
      <template #editor>
        <GlossaryEditor
          v-if="editing"
          :item="editing.item"
          :error="glossary.error.value"
          :is-saving="glossary.saving.value"
          @save="saveTerm"
          @close="editing = null"
        />
      </template>
    </TrainItemList>

    <p
      v-if="glossary.error.value && !editing && !pendingDelete"
      role="alert"
      class="mb-0 text-body-main text-n-ruby-11 text-pretty"
    >
      {{ glossary.error.value }}
    </p>

    <Dialog
      ref="deleteDialog"
      type="alert"
      :title="t('AI_AGENT.GLOSSARY.CONFIRM_DELETE')"
      :confirm-button-label="t('AI_AGENT.TRAIN_LIST.DELETE')"
      :is-loading="glossary.saving.value"
      @confirm="confirmDelete"
      @close="pendingDelete = null"
    >
      <p
        v-if="glossary.error.value"
        role="alert"
        class="mb-0 text-body-main text-n-ruby-11 text-pretty"
      >
        {{ glossary.error.value }}
      </p>
    </Dialog>
  </div>
</template>
