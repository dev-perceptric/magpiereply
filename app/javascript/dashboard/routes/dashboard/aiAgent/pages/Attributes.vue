<script setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import Dialog from 'dashboard/components-next/dialog/Dialog.vue';
import Button from 'dashboard/components-next/button/Button.vue';
import Switch from 'dashboard/components-next/switch/Switch.vue';
import { useTrainSection } from '../composables/useTrainSection';
import { ATTRIBUTE_TEMPLATES } from '../constants/attributeTemplates';
import { MAX_ATTRIBUTES } from '../constants/limits';
import AttributeEditor from '../components/AttributeEditor.vue';

// Shown as typed, so it sits in script where the template parser can't read it as a tag.
const NOTE_NAME = '<name>';

const { t } = useI18n();
const attributes = useTrainSection('attributes');

const items = computed(() => attributes.draft.value?.items ?? []);
const usedKeys = computed(() => items.value.map(i => i.key));
const canAdd = computed(() => items.value.length < MAX_ATTRIBUTES);
const countLabel = computed(() =>
  t('AI_AGENT.ATTRIBUTES.COUNT', {
    count: items.value.length,
    max: MAX_ATTRIBUTES,
  })
);

const purposeLabel = purpose =>
  t(`AI_AGENT.ATTRIBUTES.PURPOSES.${purpose.toUpperCase()}`);

// A template with its words filled in, in the shape the editor and the agent use.
const fromTemplate = template => {
  const base = `AI_AGENT.ATTRIBUTES.TEMPLATES.${template.id}`;
  return {
    key: template.key,
    name: t(`${base}.NAME`),
    description: t(`${base}.DESCRIPTION`),
    purpose: template.purpose,
    values: template.values.map(value => ({
      name: t(`${base}.VALUES.${value}.NAME`),
      description: t(`${base}.VALUES.${value}.DESCRIPTION`),
    })),
    enabled: true,
  };
};
const templates = computed(() =>
  ATTRIBUTE_TEMPLATES.map(template => ({
    key: template.key,
    purpose: template.purpose,
    ...fromTemplate(template),
  }))
);

const saveItems = next => attributes.save({ items: next });

// The editor: `editing` is { initial } while it is open; initial is null for a blank form.
const editing = ref(null);
const openEditor = initial => {
  attributes.discardError();
  editing.value = { initial };
};
const saveAttribute = async attribute => {
  const exists = usedKeys.value.includes(attribute.key);
  const next = exists
    ? items.value.map(i => (i.key === attribute.key ? attribute : i))
    : [...items.value, attribute];
  if (await saveItems(next)) editing.value = null;
};
// Keys the editor must not reuse: all but the attribute being edited.
const takenKeys = computed(() =>
  usedKeys.value.filter(key => key !== editing.value?.initial?.key)
);

const toggle = (key, enabled) =>
  saveItems(items.value.map(i => (i.key === key ? { ...i, enabled } : i)));

const deleteDialog = ref(null);
const pendingDelete = ref(null);
const askDelete = item => {
  attributes.discardError();
  pendingDelete.value = item;
  deleteDialog.value?.open();
};
const confirmDelete = async () => {
  const key = pendingDelete.value?.key;
  if (await saveItems(items.value.filter(i => i.key !== key))) {
    deleteDialog.value?.close();
  }
};
</script>

<template>
  <div class="flex flex-col gap-8 max-w-3xl">
    <header class="flex items-start justify-between gap-3">
      <div class="flex flex-col gap-1">
        <h1 class="text-heading-1 text-n-slate-12">
          {{ t('AI_AGENT.EMPTY.ATTRIBUTES.TITLE') }}
        </h1>
        <p class="mb-0 text-body-para text-n-slate-11">
          {{ t('AI_AGENT.EMPTY.ATTRIBUTES.BODY') }}
        </p>
      </div>
      <div class="flex items-center gap-3 shrink-0">
        <span class="text-body-main tabular-nums text-n-slate-11">
          {{ countLabel }}
        </span>
        <Button
          :label="t('AI_AGENT.ATTRIBUTES.CREATE')"
          size="sm"
          :disabled="!canAdd || !attributes.draft.value"
          @click="openEditor(null)"
        />
      </div>
    </header>

    <section v-if="attributes.draft.value" class="flex flex-col gap-3">
      <h2 class="text-heading-2 text-n-slate-12">
        {{ t('AI_AGENT.ATTRIBUTES.YOURS') }}
      </h2>
      <p v-if="!items.length" class="mb-0 text-body-main text-n-slate-10">
        {{ t('AI_AGENT.ATTRIBUTES.EMPTY') }}
      </p>
      <ul v-else class="reset-base list-none m-0 p-0 flex flex-col gap-3">
        <li
          v-for="item in items"
          :key="item.key"
          class="flex flex-col gap-3 p-4 rounded-xl outline outline-1 outline-n-weak bg-n-solid-1"
        >
          <div class="flex items-center gap-3">
            <span class="text-body-main font-medium text-n-slate-12 truncate">
              {{ item.name }}
            </span>
            <span
              class="px-2 py-0.5 rounded-md bg-n-alpha-2 text-label-small text-n-slate-11"
            >
              {{ purposeLabel(item.purpose) }}
            </span>
            <span class="flex-1" />
            <Switch
              :model-value="item.enabled"
              :disabled="attributes.saving.value"
              :aria-label="
                t('AI_AGENT.ATTRIBUTES.ON_LABEL', { name: item.name })
              "
              @update:model-value="toggle(item.key, $event)"
            />
            <Button
              :label="t('AI_AGENT.ATTRIBUTES.EDIT')"
              size="sm"
              variant="ghost"
              color="slate"
              @click="openEditor(item)"
            />
            <Button
              :label="t('AI_AGENT.ATTRIBUTES.DELETE')"
              size="sm"
              variant="ghost"
              color="ruby"
              @click="askDelete(item)"
            />
          </div>
          <p
            v-if="item.description"
            class="mb-0 text-body-main text-n-slate-11"
          >
            {{ item.description }}
          </p>
          <ul class="reset-base list-none m-0 p-0 flex flex-wrap gap-1.5">
            <li
              v-for="value in item.values"
              :key="value.name"
              class="px-2 py-0.5 rounded-full bg-n-alpha-2 text-label-small text-n-slate-12"
            >
              {{ value.name }}
            </li>
          </ul>
        </li>
      </ul>
      <p class="mb-0 text-body-main text-n-slate-11">
        {{ t('AI_AGENT.ATTRIBUTES.NOTE', { name: NOTE_NAME }) }}
      </p>
    </section>

    <section v-if="attributes.draft.value" class="flex flex-col gap-3">
      <h2 class="text-heading-2 text-n-slate-12">
        {{ t('AI_AGENT.ATTRIBUTES.TEMPLATES_TITLE') }}
      </h2>
      <ul
        class="reset-base list-none m-0 p-0 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3"
      >
        <li
          v-for="template in templates"
          :key="template.key"
          :data-test="`template-${template.key}`"
          class="flex flex-col gap-2 p-4 rounded-xl outline outline-1 outline-n-weak bg-n-solid-1"
        >
          <span class="text-label-small text-n-slate-11">
            {{ purposeLabel(template.purpose) }}
          </span>
          <span class="text-body-main font-medium text-n-slate-12">
            {{ template.name }}
          </span>
          <p class="flex-1 mb-0 text-body-main text-n-slate-11">
            {{ template.description }}
          </p>
          <div>
            <Button
              :label="
                usedKeys.includes(template.key)
                  ? t('AI_AGENT.ATTRIBUTES.ADDED')
                  : t('AI_AGENT.ATTRIBUTES.ADD')
              "
              size="sm"
              variant="faded"
              :disabled="usedKeys.includes(template.key) || !canAdd"
              @click="openEditor(template)"
            />
          </div>
        </li>
      </ul>
    </section>

    <p
      v-if="attributes.error.value && !editing && !pendingDelete"
      role="alert"
      class="mb-0 text-body-main text-n-ruby-11"
    >
      {{ attributes.error.value }}
    </p>

    <AttributeEditor
      v-if="editing"
      :initial="editing.initial"
      :taken-keys="takenKeys"
      :error="attributes.error.value"
      :is-saving="attributes.saving.value"
      @save="saveAttribute"
      @close="editing = null"
    />
    <Dialog
      ref="deleteDialog"
      type="alert"
      :title="t('AI_AGENT.ATTRIBUTES.CONFIRM_DELETE')"
      :confirm-button-label="t('AI_AGENT.ATTRIBUTES.DELETE')"
      :is-loading="attributes.saving.value"
      @confirm="confirmDelete"
      @close="pendingDelete = null"
    >
      <p
        v-if="attributes.error.value"
        role="alert"
        class="mb-0 text-body-main text-n-ruby-11"
      >
        {{ attributes.error.value }}
      </p>
    </Dialog>
  </div>
</template>
