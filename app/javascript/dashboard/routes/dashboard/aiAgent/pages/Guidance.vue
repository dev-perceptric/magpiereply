<script setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import Dialog from 'dashboard/components-next/dialog/Dialog.vue';
import { useTrainSection } from '../composables/useTrainSection';
import { MAX_GUIDANCE_TOTAL, MAX_GUIDELINES } from '../constants/limits';
import GuidanceBasics from '../components/GuidanceBasics.vue';
import GuidanceCategory from '../components/GuidanceCategory.vue';
import GuidanceEditor from '../components/GuidanceEditor.vue';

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
const summary = computed(() => {
  const value = basics.draft.value;
  if (!value) return '';
  return t('AI_AGENT.GUIDANCE.BASICS.SUMMARY', {
    tone: t(`AI_AGENT.GUIDANCE.BASICS.TONES.${value.tone.toUpperCase()}`),
    length: t(`AI_AGENT.GUIDANCE.BASICS.LENGTHS.${value.length.toUpperCase()}`),
  });
});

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
const confirmDelete = async () => {
  const id = pendingDelete.value?.id;
  if (await saveItems(items.value.filter(i => i.id !== id))) {
    deleteDialog.value?.close();
  }
};
</script>

<template>
  <div class="flex flex-col gap-8 max-w-3xl">
    <header class="flex flex-col gap-1">
      <h1 class="text-heading-1 text-n-slate-12">
        {{ t('AI_AGENT.EMPTY.GUIDANCE.TITLE') }}
      </h1>
      <p class="text-body-para text-n-slate-11">
        {{ t('AI_AGENT.EMPTY.GUIDANCE.BODY') }}
      </p>
    </header>

    <section class="flex flex-col gap-3">
      <div class="flex items-baseline justify-between gap-3">
        <h2 class="text-heading-2 text-n-slate-12">
          {{ t('AI_AGENT.GUIDANCE.BASICS.TITLE') }}
        </h2>
        <span class="text-body-main text-n-slate-11">{{ summary }}</span>
      </div>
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
