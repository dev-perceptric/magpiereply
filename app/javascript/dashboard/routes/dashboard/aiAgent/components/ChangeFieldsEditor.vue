<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from 'dashboard/components-next/button/Button.vue';
import TextArea from 'dashboard/components-next/textarea/TextArea.vue';
import FieldLabel from './FieldLabel.vue';
import InlineEditor from './InlineEditor.vue';
import {
  MAX_COMPANY_SUMMARY,
  MAX_ESCALATION_GUIDELINE,
  MAX_EXPECTED,
  MAX_PERSONA,
  MAX_QUESTION,
} from '../constants/limits';
import { fieldLabel } from '../helpers/changeText';

// Edits the words of a draft that has no editor of its own: the persona and company
// summary, an escalation guideline, or a test question with its answer.
const props = defineProps({
  change: { type: Object, required: true },
  isSaving: { type: Boolean, default: false },
});
const emit = defineEmits(['save', 'close']);
const { t } = useI18n();

const LIMITS = {
  persona: MAX_PERSONA,
  company_summary: MAX_COMPANY_SUMMARY,
  text: MAX_ESCALATION_GUIDELINE,
  question: MAX_QUESTION,
  expected: MAX_EXPECTED,
};

const panelRef = ref(null);
const { section, value } = props.change;
const fields = Object.keys(LIMITS)
  .filter(key => key in value)
  .map(key => ({
    key,
    id: `draft-${props.change.id}-${key}`,
    label: t(fieldLabel(section, key)),
    max: LIMITS[key],
  }));
const words = reactive(
  Object.fromEntries(fields.map(({ key }) => [key, value[key]]))
);

const invalid = computed(() =>
  fields.some(({ key, max }) => !words[key].trim() || words[key].length > max)
);
const submit = () => {
  if (invalid.value) return;
  const trimmed = fields.map(({ key }) => [key, words[key].trim()]);
  emit('save', { ...value, ...Object.fromEntries(trimmed) });
};

onMounted(() => panelRef.value?.open());
</script>

<template>
  <InlineEditor
    ref="panelRef"
    :title="t('AI_AGENT.REVIEW.EDIT_TITLE')"
    @close="emit('close')"
  >
    <form
      :id="`draft-form-${change.id}`"
      class="flex flex-col gap-4"
      @submit.prevent="submit"
    >
      <div v-for="field in fields" :key="field.key">
        <FieldLabel
          :for="field.id"
          icon="i-lucide-pencil-line"
          :label="field.label"
        />
        <TextArea
          :id="field.id"
          v-model="words[field.key]"
          auto-height
          show-character-count
          :max-length="field.max"
        />
      </div>
    </form>
    <template #footer>
      <div class="flex justify-end gap-2">
        <Button
          type="button"
          variant="faded"
          color="slate"
          :label="t('AI_AGENT.REVIEW.CANCEL')"
          @click="panelRef?.close()"
        />
        <Button
          type="submit"
          color="teal"
          :form="`draft-form-${change.id}`"
          :label="t('AI_AGENT.REVIEW.SAVE')"
          :disabled="invalid"
          :is-loading="isSaving"
        />
      </div>
    </template>
  </InlineEditor>
</template>
