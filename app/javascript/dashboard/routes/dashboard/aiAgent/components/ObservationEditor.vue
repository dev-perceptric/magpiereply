<script setup>
import { computed, onMounted, ref, useId } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from 'dashboard/components-next/button/Button.vue';
import InlineEditor from './InlineEditor.vue';
import FieldLabel from './FieldLabel.vue';
import Input from 'dashboard/components-next/input/Input.vue';
import TextArea from 'dashboard/components-next/textarea/TextArea.vue';
import Switch from 'dashboard/components-next/switch/Switch.vue';
import { newId } from '../constants/ids';
import { MAX_CONDITION, MAX_OBSERVATION_TITLE } from '../constants/limits';

const props = defineProps({
  // An existing observation, or null for a new one.
  item: { type: Object, default: null },
  error: { type: String, default: '' },
  isSaving: { type: Boolean, default: false },
});
const emit = defineEmits(['save', 'close']);
const { t } = useI18n();
// Two of these can be open at once while reviewing AI drafts, so each one's fields get their own ids.
const uid = useId();

const panelRef = ref(null);
const id = props.item?.id ?? newId();
const title = ref(props.item?.title ?? '');
const condition = ref(props.item?.condition ?? '');
const enabled = ref(props.item?.enabled ?? true);

const invalid = computed(
  () =>
    !title.value.trim() ||
    !condition.value.trim() ||
    title.value.length > MAX_OBSERVATION_TITLE ||
    condition.value.length > MAX_CONDITION
);

const submit = () => {
  if (invalid.value) return;
  emit('save', {
    id,
    title: title.value.trim(),
    condition: condition.value.trim(),
    enabled: enabled.value,
  });
};

onMounted(() => panelRef.value?.open());
</script>

<template>
  <InlineEditor
    ref="panelRef"
    icon="i-lucide-eye"
    :title="
      item
        ? t('AI_AGENT.OBSERVATIONS.EDITOR.EDIT_TITLE')
        : t('AI_AGENT.OBSERVATIONS.EDITOR.NEW_TITLE')
    "
    @close="emit('close')"
  >
    <form
      :id="`observation-form-${uid}`"
      class="flex flex-col gap-4"
      @submit.prevent="submit"
    >
      <div>
        <FieldLabel
          :for="`observation-title-${uid}`"
          icon="i-lucide-type"
          :label="t('AI_AGENT.OBSERVATIONS.EDITOR.TITLE')"
          :hint="t('AI_AGENT.OBSERVATIONS.EDITOR.TITLE_HINT')"
        />
        <Input
          :id="`observation-title-${uid}`"
          v-model="title"
          :aria-label="t('AI_AGENT.OBSERVATIONS.EDITOR.TITLE')"
          :maxlength="MAX_OBSERVATION_TITLE"
        />
      </div>
      <div>
        <FieldLabel
          :for="`observation-condition-${uid}`"
          icon="i-lucide-clock"
          :label="t('AI_AGENT.OBSERVATIONS.EDITOR.CONDITION')"
          :hint="t('AI_AGENT.OBSERVATIONS.EDITOR.CONDITION_HINT')"
        />
        <TextArea
          :id="`observation-condition-${uid}`"
          v-model="condition"
          auto-height
          :max-length="MAX_CONDITION"
          :message-type="condition.length > MAX_CONDITION ? 'error' : 'info'"
        />
      </div>
      <div class="flex items-center gap-2">
        <Switch
          v-model="enabled"
          color="teal"
          :aria-label="t('AI_AGENT.OBSERVATIONS.EDITOR.ON')"
        />
        <FieldLabel
          class="!mb-0"
          icon="i-lucide-power"
          :label="t('AI_AGENT.OBSERVATIONS.EDITOR.ON')"
          :hint="t('AI_AGENT.OBSERVATIONS.EDITOR.ON_HINT')"
        />
      </div>
      <p
        v-if="error"
        role="alert"
        class="mb-0 text-body-main text-n-ruby-11 text-pretty"
      >
        {{ error }}
      </p>
    </form>
    <template #footer>
      <div class="flex justify-end gap-2">
        <Button
          type="button"
          :label="t('AI_AGENT.OBSERVATIONS.EDITOR.CANCEL')"
          variant="faded"
          color="slate"
          @click="panelRef?.close()"
        />
        <Button
          color="teal"
          type="submit"
          :form="`observation-form-${uid}`"
          :label="t('AI_AGENT.OBSERVATIONS.EDITOR.SAVE')"
          :disabled="invalid"
          :is-loading="isSaving"
        />
      </div>
    </template>
  </InlineEditor>
</template>
