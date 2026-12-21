<script setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import Dialog from 'dashboard/components-next/dialog/Dialog.vue';
import { useTrainSection } from '../composables/useTrainSection';
import { MAX_OBSERVATIONS } from '../constants/limits';
import AgentPageHeader from '../components/AgentPageHeader.vue';
import ObservationEditor from '../components/ObservationEditor.vue';
import TrainItemList from '../components/TrainItemList.vue';

const { t } = useI18n();
const observations = useTrainSection('observations');
const guidance = useTrainSection('guidance');

const items = computed(() => observations.draft.value?.items ?? []);
const policiesUsing = id =>
  (guidance.draft.value?.items ?? []).filter(p =>
    (p.observation_ids ?? []).includes(id)
  );

const saveItems = next => observations.save({ items: next });

const editing = ref(null);
const openEditor = item => {
  observations.discardError();
  editing.value = { item };
};
const saveObservation = async observation => {
  const exists = items.value.some(i => i.id === observation.id);
  const next = exists
    ? items.value.map(i => (i.id === observation.id ? observation : i))
    : [...items.value, observation];
  if (await saveItems(next)) editing.value = null;
};

const toggle = (id, enabled) =>
  saveItems(items.value.map(i => (i.id === id ? { ...i, enabled } : i)));

const deleteDialog = ref(null);
const pendingDelete = ref(null);
const pendingPolicies = computed(() =>
  pendingDelete.value ? policiesUsing(pendingDelete.value.id) : []
);
const askDelete = item => {
  observations.discardError();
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
    <AgentPageHeader :title="t('AI_AGENT.EMPTY.OBSERVATIONS.TITLE')" />

    <TrainItemList
      v-if="observations.draft.value"
      :editing="editing"
      :items="items"
      :search-keys="['title', 'condition']"
      icon="i-lucide-eye"
      :empty-title="t('AI_AGENT.OBSERVATIONS.EMPTY_TITLE')"
      :empty-body="t('AI_AGENT.OBSERVATIONS.EMPTY_BODY')"
      :add-label="t('AI_AGENT.OBSERVATIONS.NEW')"
      :search-label="t('AI_AGENT.OBSERVATIONS.SEARCH')"
      :no-match-label="t('AI_AGENT.OBSERVATIONS.NO_MATCH')"
      :max="MAX_OBSERVATIONS"
      :is-saving="observations.saving.value"
      @add="openEditor(null)"
      @edit="openEditor"
      @toggle="toggle"
      @delete="askDelete"
    >
      <template #title="{ item }">{{ item.title }}</template>
      <template #body="{ item }">{{ item.condition }}</template>
      <template #chips="{ item }">
        <span
          v-if="policiesUsing(item.id).length"
          class="flex items-center gap-1 text-label-small text-n-slate-11 text-pretty"
        >
          <span class="size-3 i-lucide-compass" aria-hidden="true" />
          {{
            t(
              'AI_AGENT.OBSERVATIONS.USED_BY',
              { count: policiesUsing(item.id).length },
              policiesUsing(item.id).length
            )
          }}
        </span>
      </template>
      <template #editor>
        <ObservationEditor
          v-if="editing"
          :item="editing.item"
          :error="observations.error.value"
          :is-saving="observations.saving.value"
          @save="saveObservation"
          @close="editing = null"
        />
      </template>
    </TrainItemList>

    <p
      v-if="observations.error.value && !editing && !pendingDelete"
      role="alert"
      class="mb-0 text-body-main text-n-ruby-11 text-pretty"
    >
      {{ observations.error.value }}
    </p>

    <Dialog
      ref="deleteDialog"
      type="alert"
      :title="t('AI_AGENT.OBSERVATIONS.CONFIRM_DELETE')"
      :confirm-button-label="t('AI_AGENT.TRAIN_LIST.DELETE')"
      :is-loading="observations.saving.value"
      @confirm="confirmDelete"
      @close="pendingDelete = null"
    >
      <div v-if="pendingPolicies.length" class="flex flex-col gap-2">
        <p class="mb-0 text-body-main text-n-slate-11 text-pretty">
          {{ t('AI_AGENT.OBSERVATIONS.DELETE_USED_BY') }}
        </p>
        <ul class="m-0 ps-5 text-body-main text-n-slate-12 text-pretty">
          <li v-for="policy in pendingPolicies" :key="policy.id">
            {{ policy.title }}
          </li>
        </ul>
      </div>
      <p
        v-if="observations.error.value"
        role="alert"
        class="mb-0 text-body-main text-n-ruby-11 text-pretty"
      >
        {{ observations.error.value }}
      </p>
    </Dialog>
  </div>
</template>
