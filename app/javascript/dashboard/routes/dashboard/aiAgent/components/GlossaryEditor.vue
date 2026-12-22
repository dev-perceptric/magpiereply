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
import { MAX_MEANING, MAX_SYNONYMS, MAX_TERM } from '../constants/limits';

const props = defineProps({
  // An existing term, or null for a new one.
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
const term = ref(props.item?.term ?? '');
const meaning = ref(props.item?.meaning ?? '');
const synonyms = ref([...(props.item?.synonyms ?? [])]);
const enabled = ref(props.item?.enabled ?? true);
const draftSynonym = ref('');
const overLimit = ref(false);

const addSynonym = () => {
  const word = draftSynonym.value.trim();
  if (!word) return;
  if (synonyms.value.length >= MAX_SYNONYMS) {
    overLimit.value = true;
    return;
  }
  const known = synonyms.value.some(
    s => s.toLowerCase() === word.toLowerCase()
  );
  if (!known) synonyms.value.push(word);
  draftSynonym.value = '';
};
const removeSynonym = word => {
  synonyms.value = synonyms.value.filter(s => s !== word);
  overLimit.value = false;
};

const invalid = computed(
  () =>
    !term.value.trim() ||
    !meaning.value.trim() ||
    term.value.length > MAX_TERM ||
    meaning.value.length > MAX_MEANING
);

const submit = () => {
  if (invalid.value) return;
  addSynonym();
  emit('save', {
    id,
    term: term.value.trim(),
    meaning: meaning.value.trim(),
    synonyms: synonyms.value,
    enabled: enabled.value,
  });
};

onMounted(() => panelRef.value?.open());
</script>

<template>
  <InlineEditor
    ref="panelRef"
    icon="i-lucide-book-a"
    :title="
      item
        ? t('AI_AGENT.GLOSSARY.EDITOR.EDIT_TITLE')
        : t('AI_AGENT.GLOSSARY.EDITOR.NEW_TITLE')
    "
    @close="emit('close')"
  >
    <form
      :id="`glossary-form-${uid}`"
      class="flex flex-col gap-4"
      @submit.prevent="submit"
    >
      <div>
        <FieldLabel
          :for="`glossary-term-${uid}`"
          icon="i-lucide-type"
          :label="t('AI_AGENT.GLOSSARY.EDITOR.TERM')"
          :hint="t('AI_AGENT.GLOSSARY.EDITOR.TERM_HINT')"
        />
        <Input
          :id="`glossary-term-${uid}`"
          v-model="term"
          :aria-label="t('AI_AGENT.GLOSSARY.EDITOR.TERM')"
          :maxlength="MAX_TERM"
        />
      </div>
      <div>
        <FieldLabel
          :for="`glossary-meaning-${uid}`"
          icon="i-lucide-book-open"
          :label="t('AI_AGENT.GLOSSARY.EDITOR.MEANING')"
          :hint="t('AI_AGENT.GLOSSARY.EDITOR.MEANING_HINT')"
        />
        <TextArea
          :id="`glossary-meaning-${uid}`"
          v-model="meaning"
          auto-height
          :max-length="MAX_MEANING"
          :message="
            t('AI_AGENT.GLOSSARY.EDITOR.MEANING_COUNT', {
              count: meaning.length,
              max: MAX_MEANING,
            })
          "
          :message-type="meaning.length > MAX_MEANING ? 'error' : 'info'"
        />
      </div>
      <div class="flex flex-col gap-2">
        <FieldLabel
          :for="`glossary-synonym-${uid}`"
          class="!-mb-1"
          icon="i-lucide-replace"
          :label="t('AI_AGENT.GLOSSARY.EDITOR.SYNONYMS')"
          :hint="t('AI_AGENT.GLOSSARY.EDITOR.SYNONYMS_HINT')"
        />
        <Input
          :id="`glossary-synonym-${uid}`"
          v-model="draftSynonym"
          :aria-label="t('AI_AGENT.GLOSSARY.EDITOR.SYNONYMS')"
          :maxlength="MAX_TERM"
          :message="overLimit ? t('AI_AGENT.GLOSSARY.EDITOR.SYNONYMS_MAX') : ''"
          :message-type="overLimit ? 'error' : 'info'"
          @keydown.enter.prevent="addSynonym"
        />
        <ul
          v-if="synonyms.length"
          class="reset-base flex flex-wrap gap-2 p-0 m-0 list-none"
        >
          <li
            v-for="word in synonyms"
            :key="word"
            class="inline-flex items-center gap-1 ps-2 pe-1 py-0.5 text-label-small rounded-full bg-n-alpha-2 text-n-slate-12 text-pretty"
          >
            {{ word }}
            <button
              type="button"
              class="inline-flex items-center justify-center p-0.5 border-0 rounded-full bg-transparent cursor-pointer text-n-slate-11 hover:text-n-slate-12"
              :aria-label="t('AI_AGENT.GLOSSARY.EDITOR.REMOVE', { word })"
              @click="removeSynonym(word)"
            >
              <span class="size-3 i-lucide-x" aria-hidden="true" />
            </button>
          </li>
        </ul>
      </div>
      <div class="flex items-center gap-2">
        <Switch
          v-model="enabled"
          color="teal"
          :aria-label="t('AI_AGENT.GLOSSARY.EDITOR.ON')"
        />
        <FieldLabel
          class="!mb-0"
          icon="i-lucide-power"
          :label="t('AI_AGENT.GLOSSARY.EDITOR.ON')"
          :hint="t('AI_AGENT.GLOSSARY.EDITOR.ON_HINT')"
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
          :label="t('AI_AGENT.GLOSSARY.EDITOR.CANCEL')"
          variant="faded"
          color="slate"
          @click="panelRef?.close()"
        />
        <Button
          color="teal"
          type="submit"
          :form="`glossary-form-${uid}`"
          :label="t('AI_AGENT.GLOSSARY.EDITOR.SAVE')"
          :disabled="invalid"
          :is-loading="isSaving"
        />
      </div>
    </template>
  </InlineEditor>
</template>
