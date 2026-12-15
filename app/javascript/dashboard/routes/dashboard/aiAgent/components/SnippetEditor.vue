<script setup>
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import Dialog from 'dashboard/components-next/dialog/Dialog.vue';
import Input from 'dashboard/components-next/input/Input.vue';
import TextArea from 'dashboard/components-next/textarea/TextArea.vue';
import { MAX_SNIPPET_BODY, MAX_SNIPPET_TITLE } from '../constants/limits';

const props = defineProps({
  // What the form starts with. `isEdit` marks an existing snippet.
  initialTitle: { type: String, default: '' },
  initialBody: { type: String, default: '' },
  isEdit: { type: Boolean, default: false },
  error: { type: String, default: '' },
  isSaving: { type: Boolean, default: false },
});
const emit = defineEmits(['save', 'close']);
const { t } = useI18n();

const dialogRef = ref(null);
const title = ref(props.initialTitle.slice(0, MAX_SNIPPET_TITLE));
const body = ref(props.initialBody);

const countLabel = computed(() =>
  t('AI_AGENT.CONTENT.SNIPPET_EDITOR.COUNT', {
    count: body.value.length.toLocaleString(),
    max: MAX_SNIPPET_BODY.toLocaleString(),
  })
);
const invalid = computed(
  () =>
    !title.value.trim() ||
    !body.value.trim() ||
    title.value.length > MAX_SNIPPET_TITLE ||
    body.value.length > MAX_SNIPPET_BODY
);

const submit = () => {
  if (invalid.value) return;
  emit('save', { title: title.value.trim(), body: body.value.trim() });
};

onMounted(() => dialogRef.value?.open());
</script>

<template>
  <Dialog
    ref="dialogRef"
    :title="
      isEdit
        ? t('AI_AGENT.CONTENT.SNIPPET_EDITOR.EDIT_TITLE')
        : t('AI_AGENT.CONTENT.SNIPPET_EDITOR.NEW_TITLE')
    "
    :description="isEdit ? t('AI_AGENT.CONTENT.SNIPPET_EDITOR.EDIT_HINT') : ''"
    :confirm-button-label="t('AI_AGENT.CONTENT.SNIPPET_EDITOR.SAVE')"
    :disable-confirm-button="invalid"
    :is-loading="isSaving"
    @confirm="submit"
    @close="emit('close')"
  >
    <div class="flex flex-col gap-4">
      <Input
        v-model="title"
        :aria-label="t('AI_AGENT.CONTENT.SNIPPET_EDITOR.TITLE')"
        :label="t('AI_AGENT.CONTENT.SNIPPET_EDITOR.TITLE')"
        :maxlength="MAX_SNIPPET_TITLE"
      />
      <div class="flex flex-col gap-1">
        <TextArea
          v-model="body"
          auto-height
          :label="t('AI_AGENT.CONTENT.SNIPPET_EDITOR.BODY')"
          :max-length="MAX_SNIPPET_BODY"
          :message-type="body.length > MAX_SNIPPET_BODY ? 'error' : 'info'"
        />
        <span
          class="text-label-small tabular-nums text-end"
          :class="
            body.length > MAX_SNIPPET_BODY
              ? 'text-n-ruby-11'
              : 'text-n-slate-10'
          "
        >
          {{ countLabel }}
        </span>
      </div>
      <p v-if="error" role="alert" class="mb-0 text-body-main text-n-ruby-11">
        {{ error }}
      </p>
    </div>
  </Dialog>
</template>
