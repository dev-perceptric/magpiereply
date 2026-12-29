<script setup>
import { computed, nextTick, ref, useId } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from 'dashboard/components-next/button/Button.vue';
import Dialog from 'dashboard/components-next/dialog/Dialog.vue';
import Input from 'dashboard/components-next/input/Input.vue';
import Switch from 'dashboard/components-next/switch/Switch.vue';
import TextArea from 'dashboard/components-next/textarea/TextArea.vue';
import ActionMenu from '../ActionMenu.vue';
import FieldLabel from '../FieldLabel.vue';
import InlineEditor from '../InlineEditor.vue';
import SectionTitle from '../SectionTitle.vue';
import { newId } from '../../constants/ids';

// A list a voice agent works from: content, procedures, transfer contacts, pronunciations and the like.
// The first field names each row. An item only joins the list once its editor saves it, so a half-written
// one never reaches the agent.
const props = defineProps({
  icon: { type: String, required: true },
  title: { type: String, required: true },
  // [{ key, label, icon, hint?, max, area?, placeholder?, pattern? }]
  fields: { type: Array, required: true },
  // The field shown under the name.
  detailKey: { type: String, default: '' },
  max: { type: Number, required: true },
  withId: { type: Boolean, default: false },
  withSwitch: { type: Boolean, default: false },
});
const items = defineModel({ type: Array, required: true });

const { t } = useI18n();
const uid = useId();
const editor = ref(null);
// { index, values }, with index -1 for a new item. Null while nothing is open.
const editing = ref(null);

const nameKey = computed(() => props.fields[0].key);
const nameOf = item => item[nameKey.value];
const isFull = computed(() => items.value.length >= props.max);

const open = async index => {
  const blank = Object.fromEntries(props.fields.map(({ key }) => [key, '']));
  editing.value = { index, values: { ...blank, ...items.value[index] } };
  await nextTick();
  editor.value?.open();
};
const close = () => {
  editing.value = null;
};

const isValid = computed(() =>
  props.fields.every(({ key, max, pattern }) => {
    const value = editing.value?.values[key].trim();
    return value && value.length <= max && (!pattern || pattern.test(value));
  })
);
const save = () => {
  if (!isValid.value) return;
  const { index, values } = editing.value;
  const item = {
    ...values,
    ...Object.fromEntries(
      props.fields.map(({ key }) => [key, values[key].trim()])
    ),
  };
  if (index >= 0) {
    items.value = items.value.map((old, i) => (i === index ? item : old));
  } else {
    items.value = [
      ...items.value,
      {
        ...item,
        ...(props.withId ? { id: newId() } : {}),
        ...(props.withSwitch ? { enabled: true } : {}),
      },
    ];
  }
  close();
};

const setEnabled = (index, enabled) => {
  items.value = items.value.map((item, i) =>
    i === index ? { ...item, enabled } : item
  );
};

const deleteDialog = ref(null);
const deleting = ref(-1);
const askDelete = index => {
  deleting.value = index;
  deleteDialog.value?.open();
};
const confirmDelete = () => {
  items.value = items.value.filter((_, i) => i !== deleting.value);
  deleteDialog.value?.close();
};

const menuItems = computed(() => [
  {
    label: t('AI_AGENT.TRAIN_LIST.EDIT'),
    action: 'edit',
    icon: 'i-lucide-pencil',
  },
  {
    label: t('AI_AGENT.TRAIN_LIST.DELETE'),
    action: 'delete',
    icon: 'i-lucide-trash-2',
  },
]);
const onMenu = (action, index) =>
  action === 'edit' ? open(index) : askDelete(index);
</script>

<template>
  <section class="flex flex-col gap-3">
    <SectionTitle :icon="icon" :title="title">
      <Button
        :label="t('AI_AGENT.VOICE.NEW')"
        :aria-label="`${t('AI_AGENT.VOICE.NEW')}: ${title}`"
        icon="i-lucide-plus"
        variant="ghost"
        color="slate"
        size="sm"
        class="ms-auto"
        :disabled="isFull || Boolean(editing)"
        @click="open(-1)"
      />
    </SectionTitle>
    <InlineEditor
      v-if="editing"
      ref="editor"
      :title="
        editing.index < 0
          ? t('AI_AGENT.VOICE.NEW')
          : nameOf(items[editing.index])
      "
      :icon="icon"
      @close="close"
    >
      <form
        :id="`${uid}-form`"
        class="flex flex-col gap-4"
        @submit.prevent="save"
      >
        <div v-for="field in fields" :key="field.key">
          <FieldLabel
            :for="`${uid}-${field.key}`"
            :icon="field.icon"
            :label="field.label"
            :hint="field.hint"
          />
          <TextArea
            v-if="field.area"
            :id="`${uid}-${field.key}`"
            v-model="editing.values[field.key]"
            auto-height
            max-height="24rem"
            :max-length="field.max"
            :placeholder="field.placeholder"
          />
          <Input
            v-else
            :id="`${uid}-${field.key}`"
            v-model="editing.values[field.key]"
            :placeholder="field.placeholder"
          />
        </div>
      </form>
      <template #footer>
        <div class="flex justify-end gap-2">
          <Button
            type="button"
            :label="t('AI_AGENT.VOICE.CANCEL')"
            variant="faded"
            color="slate"
            size="sm"
            @click="close"
          />
          <Button
            type="submit"
            :form="`${uid}-form`"
            :label="t('AI_AGENT.VOICE.SAVE')"
            color="teal"
            size="sm"
            :disabled="!isValid"
          />
        </div>
      </template>
    </InlineEditor>
    <ul
      v-if="items.length"
      class="reset-base list-none flex flex-col divide-y divide-n-weak border-y border-n-weak"
    >
      <li
        v-for="(item, index) in items"
        :key="item.id ?? index"
        class="flex items-center gap-3 py-2.5"
      >
        <button
          type="button"
          class="reset-base !p-0 flex flex-col flex-1 min-w-0 gap-0.5 text-start rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-n-teal-9"
          :class="{ 'opacity-50': withSwitch && !item.enabled }"
          @click="open(index)"
        >
          <span class="text-body-main font-medium text-n-slate-12 truncate">
            {{ nameOf(item) }}
          </span>
          <span
            v-if="detailKey"
            class="text-label-small text-n-slate-10 truncate"
          >
            {{ item[detailKey] }}
          </span>
        </button>
        <Switch
          v-if="withSwitch"
          color="teal"
          :model-value="item.enabled"
          :aria-label="
            t('AI_AGENT.TRAIN_LIST.ON_LABEL', { title: nameOf(item) })
          "
          @update:model-value="setEnabled(index, $event)"
        />
        <ActionMenu
          :items="menuItems"
          :aria-label="t('AI_AGENT.TRAIN_LIST.MORE', { title: nameOf(item) })"
          @select="onMenu($event, index)"
        />
      </li>
    </ul>
    <Dialog
      ref="deleteDialog"
      type="alert"
      :title="
        t('AI_AGENT.VOICE.DELETE_ITEM', {
          name: items[deleting] ? nameOf(items[deleting]) : '',
        })
      "
      :confirm-button-label="t('AI_AGENT.TRAIN_LIST.DELETE')"
      @confirm="confirmDelete"
    />
  </section>
</template>
