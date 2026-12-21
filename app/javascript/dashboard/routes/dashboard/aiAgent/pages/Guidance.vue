<script setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import Dialog from 'dashboard/components-next/dialog/Dialog.vue';
import { useTrainSection } from '../composables/useTrainSection';
import { useItemStats } from '../composables/useItemStats';
import { MAX_GUIDANCE_TOTAL, MAX_GUIDELINES } from '../constants/limits';
import GuidanceCategory from '../components/GuidanceCategory.vue';
import GuidanceEditor from '../components/GuidanceEditor.vue';
import AgentPageHeader from '../components/AgentPageHeader.vue';
import IntroBanner from '../components/IntroBanner.vue';

const CATEGORIES = [
  'communication_style',
  'clarification',
  'content_sources',
  'spam',
  'other',
];

const { t } = useI18n();
const guidance = useTrainSection('guidance');
const observations = useTrainSection('observations');
const savedReplies = useTrainSection('saved_replies');
const { statFor } = useItemStats('guidance');

const items = computed(() => guidance.draft.value?.items ?? []);
const itemsIn = category => items.value.filter(i => i.category === category);
const usedCharacters = computed(() =>
  items.value.reduce((sum, i) => sum + i.text.length, 0)
);
const nearLimit = computed(
  () => usedCharacters.value > MAX_GUIDANCE_TOTAL * 0.9
);
const usageLabel = computed(() =>
  t('AI_AGENT.GUIDANCE.USAGE', {
    used: usedCharacters.value.toLocaleString(),
    max: MAX_GUIDANCE_TOTAL.toLocaleString(),
  })
);
// What the editor offers in its pickers, switched-off items included so their
// ids stay on the policy. null until the section has loaded, so the editor
// keeps ids it can't check yet.
const observationChoices = computed(() =>
  observations.draft.value
    ? observations.draft.value.items.map(o => ({
        id: o.id,
        title: o.title,
        enabled: o.enabled !== false,
      }))
    : null
);
const savedReplyChoices = computed(() =>
  savedReplies.draft.value
    ? savedReplies.draft.value.items.map(r => ({
        id: r.id,
        title: r.text.split('\n')[0],
        enabled: r.enabled !== false,
      }))
    : null
);
const saveItems = next => guidance.save({ items: next });

// The editor: `editing` is { item, category } while it is open.
const editing = ref(null);
const openEditor = (item, category) => {
  guidance.discardError();
  editing.value = { item, category: item?.category ?? category };
};
const saveGuideline = async guideline => {
  const exists = items.value.some(i => i.id === guideline.id);
  const next = exists
    ? items.value.map(i => (i.id === guideline.id ? guideline : i))
    : [...items.value, guideline];
  if (await saveItems(next)) editing.value = null;
};

const toggle = (id, enabled) =>
  saveItems(items.value.map(i => (i.id === id ? { ...i, enabled } : i)));

const deleteDialog = ref(null);
const pendingDelete = ref(null);
const turnDependentsOff = ref(true);
const askDelete = item => {
  guidance.discardError();
  pendingDelete.value = item;
  turnDependentsOff.value = true;
  deleteDialog.value?.open();
};
// Policies that need the deleted one and have no When or observations of
// their own would start applying in every chat.
const dependents = computed(() => {
  const id = pendingDelete.value?.id;
  if (!id) return [];
  return items.value.filter(i => {
    const needs = (i.links ?? []).filter(l => l.kind === 'needs');
    return (
      i.id !== id &&
      i.enabled !== false &&
      needs.some(l => l.target === id) &&
      needs.every(l => l.target === id) &&
      !i.when?.trim() &&
      !i.observation_ids?.length
    );
  });
});
// Links that point at the deleted policy go too, or the save is refused.
const confirmDelete = async () => {
  const id = pendingDelete.value?.id;
  const off = turnDependentsOff.value
    ? new Set(dependents.value.map(i => i.id))
    : new Set();
  const next = items.value
    .filter(i => i.id !== id)
    .map(i => {
      const changed = (i.links ?? []).some(l => l.target === id);
      const links = changed ? i.links.filter(l => l.target !== id) : i.links;
      return changed || off.has(i.id)
        ? { ...i, links, ...(off.has(i.id) && { enabled: false }) }
        : i;
    });
  if (await saveItems(next)) {
    deleteDialog.value?.close();
  }
};
</script>

<template>
  <div class="flex flex-col gap-7 max-w-3xl">
    <AgentPageHeader :title="t('AI_AGENT.EMPTY.GUIDANCE.TITLE')" />
    <IntroBanner
      storage-key="guidance"
      icon="i-lucide-compass"
      :title="t('AI_AGENT.INTRO.GUIDANCE.TITLE')"
      :body="t('AI_AGENT.INTRO.GUIDANCE.BODY')"
    />

    <template v-if="guidance.draft.value">
      <GuidanceCategory
        v-for="category in CATEGORIES"
        :key="category"
        :category="category"
        :items="itemsIn(category)"
        :can-add="items.length < MAX_GUIDELINES"
        :is-saving="guidance.saving.value"
        :stat-for="statFor"
        @new="openEditor(null, $event)"
        @edit="openEditor($event)"
        @delete="askDelete"
        @toggle="toggle"
      />
      <p
        class="mb-0 text-body-main"
        :class="nearLimit ? 'text-n-ruby-11' : 'text-n-slate-11'"
      >
        {{ usageLabel }}
      </p>
    </template>
    <p
      v-if="guidance.error.value && !editing && !pendingDelete"
      role="alert"
      class="mb-0 text-body-main text-n-ruby-11"
    >
      {{ guidance.error.value }}
    </p>

    <GuidanceEditor
      v-if="editing"
      :item="editing.item"
      :category="editing.category"
      :policies="items"
      :observations="observationChoices"
      :saved-replies="savedReplyChoices"
      :error="guidance.error.value"
      :is-saving="guidance.saving.value"
      @save="saveGuideline"
      @close="editing = null"
    />
    <Dialog
      ref="deleteDialog"
      type="alert"
      :title="t('AI_AGENT.GUIDANCE.CONFIRM_DELETE')"
      :confirm-button-label="t('AI_AGENT.GUIDANCE.DELETE')"
      :is-loading="guidance.saving.value"
      @confirm="confirmDelete"
      @close="pendingDelete = null"
    >
      <div v-if="dependents.length" class="flex flex-col gap-2">
        <p class="mb-0 text-body-main text-n-slate-12">
          {{ t('AI_AGENT.GUIDANCE.DELETE_DEPENDENTS') }}
        </p>
        <ul class="mb-0 text-body-main text-n-slate-11">
          <li v-for="d in dependents" :key="d.id">{{ d.title }}</li>
        </ul>
        <label class="flex items-center gap-2 text-body-main text-n-slate-12">
          <input v-model="turnDependentsOff" type="checkbox" class="m-0" />
          {{ t('AI_AGENT.GUIDANCE.TURN_OFF_DEPENDENTS') }}
        </label>
      </div>
      <p
        v-if="guidance.error.value"
        role="alert"
        class="mb-0 text-body-main text-n-ruby-11"
      >
        {{ guidance.error.value }}
      </p>
    </Dialog>
  </div>
</template>
