<script setup>
import { computed, onMounted, ref, useId } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from 'dashboard/components-next/button/Button.vue';
import InlineEditor from './InlineEditor.vue';
import FieldLabel from './FieldLabel.vue';
import TextArea from 'dashboard/components-next/textarea/TextArea.vue';
import Switch from 'dashboard/components-next/switch/Switch.vue';
import { newId } from '../constants/ids';
import { MAX_REFS, MAX_SAVED_REPLY } from '../constants/limits';

const props = defineProps({
  // An existing saved reply, or null for a new one.
  item: { type: Object, default: null },
  // Observations to pick from: { id, title, enabled }.
  // null while that section hasn't loaded; ids are kept untouched until then.
  observations: { type: Array, default: null },
  error: { type: String, default: '' },
  isSaving: { type: Boolean, default: false },
});
const emit = defineEmits(['save', 'close']);
const { t } = useI18n();
// Two of these can be open at once while reviewing AI drafts, so each one's fields get their own ids.
const uid = useId();

const panelRef = ref(null);
const id = props.item?.id ?? newId();
const text = ref(props.item?.text ?? '');
const enabled = ref(props.item?.enabled ?? true);
// Ids of deleted observations are dropped; switched-off ones stay.
const observationIds = ref(
  props.observations
    ? (props.item?.observation_ids ?? []).filter(i =>
        props.observations.some(o => o.id === i)
      )
    : [...(props.item?.observation_ids ?? [])]
);
const atLimit = refId =>
  observationIds.value.length >= MAX_REFS &&
  !observationIds.value.includes(refId);

// Parlant reads a reply as a Jinja template, where these start a tag.
const hasTemplate = computed(() =>
  ['{{', '{%', '{#'].some(mark => text.value.includes(mark))
);
const tooLong = computed(() => text.value.length > MAX_SAVED_REPLY);
const invalid = computed(
  () => !text.value.trim() || tooLong.value || hasTemplate.value
);
const hint = computed(() =>
  hasTemplate.value
    ? t('AI_AGENT.SAVED_REPLIES.EDITOR.TEMPLATE_ERROR')
    : t('AI_AGENT.SAVED_REPLIES.EDITOR.COUNT', {
        count: text.value.length,
        max: MAX_SAVED_REPLY,
      })
);

const submit = () => {
  if (invalid.value) return;
  emit('save', {
    id,
    text: text.value.trim(),
    observation_ids: observationIds.value,
    enabled: enabled.value,
  });
};

onMounted(() => panelRef.value?.open());
</script>

<template>
  <InlineEditor
    ref="panelRef"
    icon="i-lucide-quote"
    :title="
      item
        ? t('AI_AGENT.SAVED_REPLIES.EDITOR.EDIT_TITLE')
        : t('AI_AGENT.SAVED_REPLIES.EDITOR.NEW_TITLE')
    "
    @close="emit('close')"
  >
    <form
      :id="`saved-reply-form-${uid}`"
      class="flex flex-col gap-4"
      @submit.prevent="submit"
    >
      <div>
        <FieldLabel
          :for="`saved-reply-text-${uid}`"
          icon="i-lucide-message-square-text"
          :label="t('AI_AGENT.SAVED_REPLIES.EDITOR.TEXT')"
          :hint="t('AI_AGENT.SAVED_REPLIES.EDITOR.TEXT_HINT')"
        />
        <TextArea
          :id="`saved-reply-text-${uid}`"
          v-model="text"
          auto-height
          :message="hint"
          :message-type="hasTemplate || tooLong ? 'error' : 'info'"
        />
      </div>
      <fieldset class="flex flex-col gap-2 p-0 m-0 border-0">
        <legend class="p-0">
          <FieldLabel
            icon="i-lucide-eye"
            :label="t('AI_AGENT.SAVED_REPLIES.EDITOR.OBSERVATIONS')"
            :hint="t('AI_AGENT.SAVED_REPLIES.EDITOR.OBSERVATIONS_HINT')"
          />
        </legend>
        <p
          v-if="observations && !observations.length"
          class="mb-0 text-body-main text-n-slate-11 text-pretty"
        >
          {{ t('AI_AGENT.SAVED_REPLIES.EDITOR.OBSERVATIONS_EMPTY') }}
        </p>
        <label
          v-for="o in observations ?? []"
          :key="o.id"
          class="flex items-center gap-2 text-body-main text-n-slate-12 text-pretty"
        >
          <input
            v-model="observationIds"
            type="checkbox"
            class="m-0"
            :value="o.id"
            :disabled="atLimit(o.id)"
          />
          <span class="truncate">{{ o.title }}</span>
          <span v-if="!o.enabled" class="text-n-slate-10 shrink-0">
            {{ t('AI_AGENT.SAVED_REPLIES.EDITOR.OFF') }}
          </span>
        </label>
      </fieldset>
      <div class="flex items-center gap-2">
        <Switch
          v-model="enabled"
          color="teal"
          :aria-label="t('AI_AGENT.SAVED_REPLIES.EDITOR.ON')"
        />
        <FieldLabel
          class="!mb-0"
          icon="i-lucide-power"
          :label="t('AI_AGENT.SAVED_REPLIES.EDITOR.ON')"
          :hint="t('AI_AGENT.SAVED_REPLIES.EDITOR.ON_HINT')"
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
          :label="t('AI_AGENT.SAVED_REPLIES.EDITOR.CANCEL')"
          variant="faded"
          color="slate"
          @click="panelRef?.close()"
        />
        <Button
          color="teal"
          type="submit"
          :form="`saved-reply-form-${uid}`"
          :label="t('AI_AGENT.SAVED_REPLIES.EDITOR.SAVE')"
          :disabled="invalid"
          :is-loading="isSaving"
        />
      </div>
    </template>
  </InlineEditor>
</template>
