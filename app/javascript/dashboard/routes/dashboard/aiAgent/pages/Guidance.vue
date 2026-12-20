<script setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import Dialog from 'dashboard/components-next/dialog/Dialog.vue';
import { useTrainSection } from '../composables/useTrainSection';
import { useItemStats } from '../composables/useItemStats';
import { MAX_GUIDANCE_TOTAL, MAX_GUIDELINES } from '../constants/limits';
import GuidanceBasics from '../components/GuidanceBasics.vue';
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
const basics = useTrainSection('basics');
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
const changeBasics = change =>
  basics.save({ ...basics.draft.value, ...change });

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
const askDelete = item => {
  guidance.discardError();
  pendingDelete.value = item;
  deleteDialog.value?.open();
};
// Links that point at the deleted policy go too, or the save is refused.
const confirmDelete = async () => {
  const id = pendingDelete.value?.id;
  const next = items.value
    .filter(i => i.id !== id)
    .map(i =>
      (i.links ?? []).some(l => l.target === id)
        ? { ...i, links: i.links.filter(l => l.target !== id) }
        : i
    );
  if (await saveItems(next)) {
    deleteDialog.value?.close();
  }
};
</script>

<template>
  <div class="flex flex-col gap-8 max-w-3xl">
    <AgentPageHeader :title="t('AI_AGENT.EMPTY.GUIDANCE.TITLE')" />
    <IntroBanner
      storage-key="guidance"
      icon="i-lucide-compass"
      :title="t('AI_AGENT.INTRO.GUIDANCE.TITLE')"
      :body="t('AI_AGENT.INTRO.GUIDANCE.BODY')"
    />

    <section class="flex flex-col gap-3">
      <h2 class="text-heading-2 text-n-slate-12">
        {{ t('AI_AGENT.GUIDANCE.BASICS.TITLE') }}
      </h2>
      <GuidanceBasics
        v-if="basics.draft.value"
        :basics="basics.draft.value"
        :is-saving="basics.saving.value"
        @change="changeBasics"
      />
      <p
        v-if="basics.error.value"
        role="alert"
        class="mb-0 text-body-main text-n-ruby-11"
      >
        {{ basics.error.value }}
      </p>
    </section>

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
