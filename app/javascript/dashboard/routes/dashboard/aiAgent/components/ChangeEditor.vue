<script setup>
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import Button from 'dashboard/components-next/button/Button.vue';
import Spinner from 'dashboard/components-next/spinner/Spinner.vue';
import ChangeFieldsEditor from './ChangeFieldsEditor.vue';
import GlossaryEditor from './GlossaryEditor.vue';
import GuidanceEditor from './GuidanceEditor.vue';
import ObservationEditor from './ObservationEditor.vue';
import SavedReplyEditor from './SavedReplyEditor.vue';

// Opens the editor a draft's section already uses, so editing a draft feels the
// same as editing the item later.
const props = defineProps({
  change: { type: Object, required: true },
  isSaving: { type: Boolean, default: false },
});
const emit = defineEmits(['save', 'close']);
const { t } = useI18n();

const EDITORS = {
  guidance: GuidanceEditor,
  observations: ObservationEditor,
  saved_replies: SavedReplyEditor,
  glossary: GlossaryEditor,
};
// The lists an editor offers in its pickers. It drops links to items it can't
// find, so it opens only once they're here.
const LISTS_NEEDED = {
  guidance: ['guidance', 'observations', 'saved_replies'],
  saved_replies: ['observations'],
};

const { section, value } = props.change;
const editor = EDITORS[section];
const lists = ref({});
const loading = ref(true);
const error = ref('');

const choices = (items, nameOf) =>
  items?.map(item => ({
    id: item.id,
    title: nameOf(item),
    enabled: item.enabled !== false,
  }));

const editorProps = computed(() => {
  const observations = choices(lists.value.observations, o => o.title);
  if (section === 'guidance') {
    return {
      category: value.category,
      policies: lists.value.guidance,
      observations,
      savedReplies: choices(
        lists.value.saved_replies,
        reply => reply.text.split('\n')[0]
      ),
    };
  }
  return section === 'saved_replies' ? { observations } : {};
});

const loadLists = async () => {
  loading.value = true;
  error.value = '';
  try {
    const entries = await Promise.all(
      (LISTS_NEEDED[section] ?? []).map(async name => {
        const { data } = await aiAgentAPI.trainSection(name);
        return [name, data.draft.value.items];
      })
    );
    lists.value = Object.fromEntries(entries);
  } catch (caught) {
    error.value = caught?.response?.data?.error || t('AI_AGENT.DRAFTING.ERROR');
  } finally {
    loading.value = false;
  }
};
onMounted(loadLists);
</script>

<template>
  <div v-if="loading" class="flex justify-center py-6">
    <Spinner />
  </div>
  <div v-else-if="error" class="flex flex-col gap-3">
    <p role="alert" class="m-0 text-body-main text-n-ruby-11 text-pretty">
      {{ error }}
    </p>
    <div class="flex flex-wrap gap-2">
      <Button
        type="button"
        size="sm"
        variant="faded"
        color="slate"
        icon="i-lucide-refresh-cw"
        :label="t('AI_AGENT.DRAFTING.TRY_AGAIN')"
        @click="loadLists"
      />
      <Button
        type="button"
        size="sm"
        variant="ghost"
        color="slate"
        :label="t('AI_AGENT.REVIEW.CANCEL')"
        @click="emit('close')"
      />
    </div>
  </div>
  <component
    :is="editor"
    v-else-if="editor"
    v-bind="editorProps"
    :item="value"
    :is-saving="isSaving"
    @save="emit('save', $event)"
    @close="emit('close')"
  />
  <ChangeFieldsEditor
    v-else
    :change="change"
    :is-saving="isSaving"
    @save="emit('save', $event)"
    @close="emit('close')"
  />
</template>
