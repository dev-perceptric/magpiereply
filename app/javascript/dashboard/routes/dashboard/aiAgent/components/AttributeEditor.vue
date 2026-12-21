<script setup>
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import InlineEditor from './InlineEditor.vue';
import FieldLabel from './FieldLabel.vue';
import Button from 'dashboard/components-next/button/Button.vue';
import Input from 'dashboard/components-next/input/Input.vue';
import MenuSelect from './MenuSelect.vue';
import TextArea from 'dashboard/components-next/textarea/TextArea.vue';
import Switch from 'dashboard/components-next/switch/Switch.vue';
import { ATTRIBUTE_PURPOSES } from '../constants/attributeTemplates';
import {
  ATTRIBUTE_KEY,
  MAX_ATTRIBUTE_DESCRIPTION,
  MAX_ATTRIBUTE_KEY,
  MAX_ATTRIBUTE_NAME,
  MAX_VALUES,
  MAX_VALUE_DESCRIPTION,
  MAX_VALUE_NAME,
  MIN_VALUES,
} from '../constants/limits';

const props = defineProps({
  // Where the form starts: an attribute, or a template turned into one. Empty for a blank form.
  initial: { type: Object, default: null },
  // Other attributes' keys, so a new one can't reuse them.
  takenKeys: { type: Array, default: () => [] },
  error: { type: String, default: '' },
  isSaving: { type: Boolean, default: false },
});
const emit = defineEmits(['save', 'close']);
const { t } = useI18n();

const dialogRef = ref(null);
const name = ref(props.initial?.name ?? '');
const savedKey = props.initial?.key ?? '';
const purpose = ref(props.initial?.purpose ?? 'routing');
const description = ref(props.initial?.description ?? '');
const values = ref(
  (props.initial?.values ?? []).map(({ name: n, description: d }) => ({
    name: n,
    description: d,
  }))
);
const enabled = ref(props.initial?.enabled ?? true);

// A key that came with the attribute never changes, so rules and chats that use it keep working.
const keyFromName = computed(() =>
  name.value
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9_]/g, '')
    .replace(/^[^a-z]+/, '')
    .replace(/_+/g, '_')
    .slice(0, MAX_ATTRIBUTE_KEY)
    .replace(/_+$/, '')
);
const key = computed(() => savedKey || keyFromName.value);

const purposeOptions = computed(() =>
  ATTRIBUTE_PURPOSES.map(value => ({
    value,
    label: t(`AI_AGENT.ATTRIBUTES.PURPOSES.${value.toUpperCase()}`),
  }))
);

const addValue = () => values.value.push({ name: '', description: '' });
const removeValue = index => values.value.splice(index, 1);

const reason = computed(() => {
  const keys = props.takenKeys;
  const names = values.value.map(v => v.name.trim().toLowerCase());
  if (!name.value.trim()) return 'NAME';
  if (description.value.length > MAX_ATTRIBUTE_DESCRIPTION) {
    return 'DESCRIPTION_LONG';
  }
  if (!ATTRIBUTE_KEY.test(key.value)) return 'KEY';
  if (keys.includes(key.value)) return 'KEY_TAKEN';
  if (values.value.length < MIN_VALUES) return 'MIN_VALUES';
  if (names.some(n => !n)) return 'VALUE_NAME';
  if (values.value.some(v => v.description.length > MAX_VALUE_DESCRIPTION)) {
    return 'VALUE_DESCRIPTION_LONG';
  }
  if (new Set(names).size !== names.length) return 'DUPLICATE_VALUES';
  return '';
});
const reasonText = computed(() =>
  reason.value
    ? t(`AI_AGENT.ATTRIBUTES.EDITOR.REASONS.${reason.value}`, {
        min: MIN_VALUES,
        max:
          reason.value === 'DESCRIPTION_LONG'
            ? MAX_ATTRIBUTE_DESCRIPTION
            : MAX_VALUE_DESCRIPTION,
      })
    : ''
);

const submit = () => {
  if (reason.value) return;
  emit('save', {
    key: key.value,
    name: name.value.trim(),
    description: description.value.trim(),
    purpose: purpose.value,
    values: values.value.map(v => ({
      name: v.name.trim(),
      description: v.description.trim(),
    })),
    enabled: enabled.value,
  });
};

onMounted(() => dialogRef.value?.open());
</script>

<template>
  <InlineEditor
    ref="dialogRef"
    icon="i-lucide-tags"
    :title="
      savedKey
        ? t('AI_AGENT.ATTRIBUTES.EDITOR.EDIT_TITLE')
        : t('AI_AGENT.ATTRIBUTES.EDITOR.NEW_TITLE')
    "
    @close="emit('close')"
  >
    <form class="flex flex-col gap-4" @submit.prevent="submit">
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <FieldLabel
            for="attribute-name"
            icon="i-lucide-type"
            :label="t('AI_AGENT.ATTRIBUTES.EDITOR.NAME')"
            :hint="t('AI_AGENT.ATTRIBUTES.EDITOR.NAME_HINT')"
          />
          <Input
            id="attribute-name"
            v-model="name"
            :aria-label="t('AI_AGENT.ATTRIBUTES.EDITOR.NAME')"
            :maxlength="MAX_ATTRIBUTE_NAME"
          />
        </div>
        <div>
          <FieldLabel
            for="attribute-key"
            icon="i-lucide-key-round"
            :label="t('AI_AGENT.ATTRIBUTES.EDITOR.KEY')"
            :hint="t('AI_AGENT.ATTRIBUTES.EDITOR.KEY_HINT')"
          />
          <Input
            id="attribute-key"
            :model-value="key"
            readonly
            :aria-label="t('AI_AGENT.ATTRIBUTES.EDITOR.KEY')"
          />
        </div>
      </div>
      <div>
        <FieldLabel
          icon="i-lucide-folder"
          :label="t('AI_AGENT.ATTRIBUTES.EDITOR.PURPOSE')"
          :hint="t('AI_AGENT.ATTRIBUTES.EDITOR.PURPOSE_HINT')"
        />
        <MenuSelect
          v-model="purpose"
          :options="purposeOptions"
          :aria-label="t('AI_AGENT.ATTRIBUTES.EDITOR.PURPOSE')"
        />
      </div>
      <div>
        <FieldLabel
          for="attribute-description"
          icon="i-lucide-align-left"
          :label="t('AI_AGENT.ATTRIBUTES.EDITOR.DESCRIPTION')"
          :hint="t('AI_AGENT.ATTRIBUTES.EDITOR.DESCRIPTION_HINT')"
        />
        <TextArea
          id="attribute-description"
          v-model="description"
          auto-height
          show-character-count
          :max-length="MAX_ATTRIBUTE_DESCRIPTION"
        />
      </div>

      <fieldset class="flex flex-col gap-2 m-0 p-0 border-0">
        <legend class="p-0">
          <FieldLabel
            icon="i-lucide-list"
            :label="t('AI_AGENT.ATTRIBUTES.EDITOR.VALUES')"
            :hint="t('AI_AGENT.ATTRIBUTES.EDITOR.VALUES_HINT')"
          />
        </legend>
        <div
          v-for="(value, index) in values"
          :key="index"
          class="flex items-start gap-2"
        >
          <div class="w-2/5">
            <Input
              v-model="value.name"
              size="sm"
              :aria-label="t('AI_AGENT.ATTRIBUTES.EDITOR.VALUE_NAME')"
              :maxlength="MAX_VALUE_NAME"
            />
          </div>
          <div class="flex-1 min-w-0">
            <Input
              v-model="value.description"
              size="sm"
              :aria-label="t('AI_AGENT.ATTRIBUTES.EDITOR.VALUE_DESCRIPTION')"
              :maxlength="MAX_VALUE_DESCRIPTION"
            />
          </div>
          <Button
            type="button"
            icon="i-lucide-x"
            size="sm"
            variant="ghost"
            color="slate"
            :aria-label="
              t('AI_AGENT.ATTRIBUTES.EDITOR.REMOVE_VALUE', {
                name: value.name,
              })
            "
            @click="removeValue(index)"
          />
        </div>
        <div>
          <Button
            color="teal"
            type="button"
            icon="i-lucide-plus"
            :label="t('AI_AGENT.ATTRIBUTES.EDITOR.ADD_VALUE')"
            size="sm"
            variant="faded"
            :disabled="values.length >= MAX_VALUES"
            @click="addValue"
          />
        </div>
      </fieldset>

      <div class="flex items-center gap-2">
        <Switch
          v-model="enabled"
          color="teal"
          :aria-label="t('AI_AGENT.ATTRIBUTES.EDITOR.ON')"
        />
        <FieldLabel
          class="!mb-0"
          icon="i-lucide-power"
          :label="t('AI_AGENT.ATTRIBUTES.EDITOR.ON')"
          :hint="t('AI_AGENT.ATTRIBUTES.EDITOR.ON_HINT')"
        />
      </div>
      <p
        v-if="error"
        role="alert"
        class="mb-0 text-body-main text-n-ruby-11 text-pretty"
      >
        {{ error }}
      </p>
      <div class="flex flex-col gap-2 w-full">
        <div class="flex items-center justify-end w-full gap-2">
          <Button
            type="button"
            variant="faded"
            color="slate"
            :label="t('DIALOG.BUTTONS.CANCEL')"
            @click="dialogRef?.close()"
          />
          <Button
            color="teal"
            data-test="save"
            type="submit"
            :label="t('AI_AGENT.ATTRIBUTES.EDITOR.SAVE')"
            :is-loading="isSaving"
            :disabled="!!reason || isSaving"
          />
        </div>
        <p
          v-if="reasonText"
          class="mb-0 text-label-small text-n-slate-11 text-end text-pretty"
        >
          {{ reasonText }}
        </p>
      </div>
    </form>
  </InlineEditor>
</template>
