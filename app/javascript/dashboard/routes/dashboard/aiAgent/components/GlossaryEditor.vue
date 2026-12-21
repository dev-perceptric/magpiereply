<script setup>
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from 'dashboard/components-next/button/Button.vue';
import SidePanel from 'dashboard/components-next/side-panel/SidePanel.vue';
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

const synonymMessage = computed(() =>
  overLimit.value
    ? t('AI_AGENT.GLOSSARY.EDITOR.SYNONYMS_MAX')
    : t('AI_AGENT.GLOSSARY.EDITOR.SYNONYMS_HINT')
);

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
  <SidePanel
    ref="panelRef"
    :title="
      item
        ? t('AI_AGENT.GLOSSARY.EDITOR.EDIT_TITLE')
        : t('AI_AGENT.GLOSSARY.EDITOR.NEW_TITLE')
    "
    @close="emit('close')"
  >
    <form
      id="glossary-form"
      class="flex flex-col gap-4"
      @submit.prevent="submit"
    >
      <Input
        id="glossary-term"
        v-model="term"
        :aria-label="t('AI_AGENT.GLOSSARY.EDITOR.TERM')"
        :label="t('AI_AGENT.GLOSSARY.EDITOR.TERM')"
        :maxlength="MAX_TERM"
      />
      <TextArea
        id="glossary-meaning"
        v-model="meaning"
        auto-height
        :label="t('AI_AGENT.GLOSSARY.EDITOR.MEANING')"
        :max-length="MAX_MEANING"
        :message="
          t('AI_AGENT.GLOSSARY.EDITOR.MEANING_COUNT', {
            count: meaning.length,
            max: MAX_MEANING,
          })
        "
        :message-type="meaning.length > MAX_MEANING ? 'error' : 'info'"
      />
      <div class="flex flex-col gap-2">
        <Input
          id="glossary-synonym"
          v-model="draftSynonym"
          :aria-label="t('AI_AGENT.GLOSSARY.EDITOR.SYNONYMS')"
          :label="t('AI_AGENT.GLOSSARY.EDITOR.SYNONYMS')"
          :maxlength="MAX_TERM"
          :message="synonymMessage"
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
            class="inline-flex items-center gap-1 ps-2 pe-1 py-0.5 text-label-small rounded-full bg-n-alpha-2 text-n-slate-12"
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
      <label class="flex items-center gap-2 text-body-main text-n-slate-12">
        <Switch v-model="enabled" color="teal" />
        {{ t('AI_AGENT.GLOSSARY.EDITOR.ON') }}
      </label>
      <p v-if="error" role="alert" class="mb-0 text-body-main text-n-ruby-11">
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
          form="glossary-form"
          :label="t('AI_AGENT.GLOSSARY.EDITOR.SAVE')"
          :disabled="invalid"
          :is-loading="isSaving"
        />
      </div>
    </template>
  </SidePanel>
</template>
