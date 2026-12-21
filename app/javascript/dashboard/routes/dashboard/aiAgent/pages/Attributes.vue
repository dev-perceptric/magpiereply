<script setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import Dialog from 'dashboard/components-next/dialog/Dialog.vue';
import Button from 'dashboard/components-next/button/Button.vue';
import Switch from 'dashboard/components-next/switch/Switch.vue';
import { useTrainSection } from '../composables/useTrainSection';
import { ATTRIBUTE_TEMPLATES } from '../constants/attributeTemplates';
import { MAX_ATTRIBUTES, COUNT_FROM_SHARE } from '../constants/limits';
import AttributeEditor from '../components/AttributeEditor.vue';
import AgentPageHeader from '../components/AgentPageHeader.vue';
import ActionMenu from '../components/ActionMenu.vue';
import SectionTitle from '../components/SectionTitle.vue';
import SectionBranch from '../components/SectionBranch.vue';

// Shown as typed, so it sits in script where the template parser can't read it as a tag.
const NOTE_NAME = '<name>';

const { t } = useI18n();

const rowMenu = computed(() => [
  {
    label: t('AI_AGENT.ATTRIBUTES.EDIT'),
    action: 'edit',
    icon: 'i-lucide-pencil',
  },
  {
    label: t('AI_AGENT.ATTRIBUTES.DELETE'),
    action: 'delete',
    icon: 'i-lucide-trash-2',
  },
]);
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
// The key of the attribute being edited in place, or null for a new one (blank or
// from a template), which opens at the top of the list.
const editingKey = computed(() => {
  const key = editing.value?.initial?.key;
  return key && usedKeys.value.includes(key) ? key : null;
});
const editingNew = computed(() => Boolean(editing.value) && !editingKey.value);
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
    <AgentPageHeader :title="t('AI_AGENT.EMPTY.ATTRIBUTES.TITLE')">
      <template #actions>
        <span
          v-if="items.length >= MAX_ATTRIBUTES * COUNT_FROM_SHARE"
          class="text-body-main tabular-nums text-n-slate-11 text-pretty"
        >
          {{ countLabel }}
        </span>
        <Button
          color="teal"
          :label="t('AI_AGENT.ATTRIBUTES.CREATE')"
          icon="i-lucide-plus"
          size="sm"
          :disabled="!canAdd || !attributes.draft.value"
          @click="openEditor(null)"
        />
      </template>
    </AgentPageHeader>

    <section
      v-if="attributes.draft.value && (items.length || editingNew)"
      class="flex flex-col gap-3"
    >
      <SectionTitle
        icon="i-lucide-tags"
        :title="t('AI_AGENT.ATTRIBUTES.YOURS')"
      />
      <SectionBranch>
        <AttributeEditor
          v-if="editingNew"
          :initial="editing.initial"
          :taken-keys="takenKeys"
          :error="attributes.error.value"
          :is-saving="attributes.saving.value"
          @save="saveAttribute"
          @close="editing = null"
        />
        <ul
          class="reset-base list-none m-0 p-0 flex flex-col divide-y divide-n-weak empty:hidden"
        >
          <template v-for="item in items" :key="item.key">
            <li v-if="item.key === editingKey" class="py-3">
              <AttributeEditor
                :initial="editing.initial"
                :taken-keys="takenKeys"
                :error="attributes.error.value"
                :is-saving="attributes.saving.value"
                @save="saveAttribute"
                @close="editing = null"
              />
            </li>
            <li v-else class="flex flex-col gap-3 py-4">
              <div class="flex items-center gap-3">
                <span
                  class="text-body-main font-medium text-n-slate-12 truncate"
                >
                  {{ item.name }}
                </span>
                <span
                  class="px-2 py-0.5 rounded-md bg-n-alpha-2 text-label-small text-n-slate-11 text-pretty"
                >
                  {{ purposeLabel(item.purpose) }}
                </span>
                <span class="flex-1" />
                <Switch
                  color="teal"
                  :model-value="item.enabled"
                  :disabled="attributes.saving.value"
                  :aria-label="
                    t('AI_AGENT.ATTRIBUTES.ON_LABEL', { name: item.name })
                  "
                  @update:model-value="toggle(item.key, $event)"
                />
                <ActionMenu
                  :items="rowMenu"
                  :aria-label="
                    t('AI_AGENT.ATTRIBUTES.MORE', { title: item.name })
                  "
                  @select="
                    $event === 'edit' ? openEditor(item) : askDelete(item)
                  "
                />
              </div>
              <p
                v-if="item.description"
                class="mb-0 text-body-main text-n-slate-11 text-pretty"
              >
                {{ item.description }}
              </p>
              <ul class="reset-base list-none m-0 p-0 flex flex-wrap gap-1.5">
                <li
                  v-for="value in item.values"
                  :key="value.name"
                  class="px-2 py-0.5 rounded-full bg-n-alpha-2 text-label-small text-n-slate-12 text-pretty"
                >
                  {{ value.name }}
                </li>
              </ul>
            </li>
          </template>
        </ul>
        <p class="mb-0 text-body-main text-n-slate-11 text-pretty">
          {{ t('AI_AGENT.ATTRIBUTES.NOTE', { name: NOTE_NAME }) }}
        </p>
      </SectionBranch>
    </section>

    <section v-if="attributes.draft.value" class="flex flex-col gap-3">
      <SectionTitle
        icon="i-lucide-layout-template"
        :title="t('AI_AGENT.ATTRIBUTES.TEMPLATES_TITLE')"
      />
      <SectionBranch>
        <ul
          class="reset-base list-none m-0 p-0 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3"
        >
          <li
            v-for="template in templates"
            :key="template.key"
            :data-test="`template-${template.key}`"
            class="flex flex-col gap-2 p-4 rounded-xl bg-n-alpha-1"
          >
            <span class="text-label-small text-n-slate-11 text-pretty">
              {{ purposeLabel(template.purpose) }}
            </span>
            <span
              class="text-body-main font-medium text-n-slate-12 text-pretty"
            >
              {{ template.name }}
            </span>
            <p class="flex-1 mb-0 text-body-main text-n-slate-11 text-pretty">
              {{ template.description }}
            </p>
            <div>
              <Button
                color="teal"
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
      </SectionBranch>
    </section>

    <p
      v-if="attributes.error.value && !editing && !pendingDelete"
      role="alert"
      class="mb-0 text-body-main text-n-ruby-11 text-pretty"
    >
      {{ attributes.error.value }}
    </p>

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
        class="mb-0 text-body-main text-n-ruby-11 text-pretty"
      >
        {{ attributes.error.value }}
      </p>
    </Dialog>
  </div>
</template>
