<script setup>
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import Dialog from 'dashboard/components-next/dialog/Dialog.vue';
import Input from 'dashboard/components-next/input/Input.vue';
import TextArea from 'dashboard/components-next/textarea/TextArea.vue';
import Switch from 'dashboard/components-next/switch/Switch.vue';
import { newId } from '../constants/ids';
import { MAX_GUIDELINE_TEXT, MAX_GUIDELINE_TITLE } from '../constants/limits';

const props = defineProps({
  // An existing guideline, or null for a new one in `category`.
  item: { type: Object, default: null },
  category: { type: String, required: true },
  error: { type: String, default: '' },
  isSaving: { type: Boolean, default: false },
});
const emit = defineEmits(['save', 'close']);
const { t } = useI18n();

const dialogRef = ref(null);
const title = ref(props.item?.title ?? '');
const text = ref(props.item?.text ?? '');
const enabled = ref(props.item?.enabled ?? true);

const fmt = n => n.toLocaleString();
const countLabel = computed(() =>
  t('AI_AGENT.GUIDANCE.EDITOR.COUNT', {
    count: fmt(text.value.length),
    max: fmt(MAX_GUIDELINE_TEXT),
  })
);
const invalid = computed(
  () =>
    !title.value.trim() ||
    !text.value.trim() ||
    title.value.length > MAX_GUIDELINE_TITLE ||
    text.value.length > MAX_GUIDELINE_TEXT
);

const submit = () => {
  if (invalid.value) return;
  emit('save', {
    id: props.item?.id ?? newId(),
    category: props.item?.category ?? props.category,
    title: title.value.trim(),
    text: text.value.trim(),
    enabled: enabled.value,
  });
};

onMounted(() => dialogRef.value?.open());
</script>

<template>
  <Dialog
    ref="dialogRef"
    :title="
      item
        ? t('AI_AGENT.GUIDANCE.EDITOR.EDIT_TITLE')
        : t('AI_AGENT.GUIDANCE.EDITOR.NEW_TITLE')
    "
    :confirm-button-label="t('AI_AGENT.GUIDANCE.EDITOR.SAVE')"
    :disable-confirm-button="invalid"
    :is-loading="isSaving"
    @confirm="submit"
    @close="emit('close')"
  >
    <div class="flex flex-col gap-4">
      <Input
        v-model="title"
        :aria-label="t('AI_AGENT.GUIDANCE.EDITOR.TITLE')"
        :label="t('AI_AGENT.GUIDANCE.EDITOR.TITLE')"
        :maxlength="MAX_GUIDELINE_TITLE"
      />
      <div class="flex flex-col gap-1">
        <TextArea
          v-model="text"
          auto-height
          :label="t('AI_AGENT.GUIDANCE.EDITOR.TEXT')"
          :max-length="MAX_GUIDELINE_TEXT"
          :message-type="text.length > MAX_GUIDELINE_TEXT ? 'error' : 'info'"
        />
        <span
          class="text-label-small tabular-nums text-end"
          :class="
            text.length > MAX_GUIDELINE_TEXT
              ? 'text-n-ruby-11'
              : 'text-n-slate-10'
          "
        >
          {{ countLabel }}
        </span>
      </div>
      <label class="flex items-center gap-2 text-body-main text-n-slate-12">
        <Switch v-model="enabled" />
        {{ t('AI_AGENT.GUIDANCE.EDITOR.ON') }}
      </label>
      <p v-if="error" role="alert" class="mb-0 text-body-main text-n-ruby-11">
        {{ error }}
      </p>
    </div>
  </Dialog>
</template>
