<script setup>
import { nextTick, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useAlert } from 'dashboard/composables';
import MagpieMemoriesAPI from 'dashboard/api/magpieMemories';
import Button from 'dashboard/components-next/button/Button.vue';
import Spinner from 'dashboard/components-next/spinner/Spinner.vue';

const props = defineProps({
  contactId: { type: [String, Number], required: true },
});
// The server keeps no longer ones.
const MAX_LENGTH = 200;

const { t } = useI18n();
const memories = ref([]);
const isLoading = ref(false);
const loadFailed = ref(false);
const editingId = ref(null);
const draft = ref('');
const savingId = ref(null);
const field = ref(null);

const load = async contactId => {
  memories.value = [];
  editingId.value = null;
  loadFailed.value = false;
  isLoading.value = true;
  try {
    const { data } = await MagpieMemoriesAPI.list(contactId);
    // Someone may have opened another chat meanwhile.
    if (contactId === props.contactId) memories.value = data.memories;
  } catch {
    if (contactId === props.contactId) loadFailed.value = true;
  } finally {
    if (contactId === props.contactId) isLoading.value = false;
  }
};

const edit = async memory => {
  editingId.value = memory.id;
  draft.value = memory.content;
  await nextTick();
  field.value?.[0]?.focus();
};

const change = async (memory, request, apply) => {
  savingId.value = memory.id;
  try {
    apply(await request());
  } catch {
    useAlert(t('CONVERSATION_SIDEBAR.MAGPIE_MEMORIES.ERROR'));
  } finally {
    savingId.value = null;
  }
};

const save = memory => {
  const content = draft.value.trim();
  if (!content) return undefined;
  return change(
    memory,
    () => MagpieMemoriesAPI.save(props.contactId, memory.id, content),
    () => {
      memory.content = content;
      editingId.value = null;
    }
  );
};

const remove = memory =>
  change(
    memory,
    () => MagpieMemoriesAPI.remove(props.contactId, memory.id),
    () => {
      memories.value = memories.value.filter(({ id }) => id !== memory.id);
    }
  );

watch(() => props.contactId, load, { immediate: true });
</script>

<template>
  <div>
    <div v-if="isLoading" class="flex justify-center py-6 text-n-slate-11">
      <Spinner />
    </div>
    <p
      v-else-if="loadFailed || !memories.length"
      class="px-4 py-4 mb-0 text-body-main text-n-slate-11 text-pretty"
    >
      {{
        loadFailed
          ? t('CONVERSATION_SIDEBAR.MAGPIE_MEMORIES.LOAD_ERROR')
          : t('CONVERSATION_SIDEBAR.MAGPIE_MEMORIES.EMPTY')
      }}
    </p>
    <ul v-else class="flex flex-col p-2 m-0 list-none">
      <li v-for="memory in memories" :key="memory.id" data-test="memory">
        <form
          v-if="editingId === memory.id"
          class="flex items-center gap-1 px-2 py-1"
          @submit.prevent="save(memory)"
          @keydown.esc.stop="editingId = null"
        >
          <input
            ref="field"
            v-model="draft"
            :maxlength="MAX_LENGTH"
            :aria-label="t('CONVERSATION_SIDEBAR.MAGPIE_MEMORIES.EDIT')"
            class="reset-base flex-1 min-w-0 h-8 px-2 rounded-lg bg-n-alpha-1 border-0 outline outline-1 -outline-offset-1 outline-n-weak focus:outline-n-teal-8 text-body-main text-n-slate-12"
          />
          <Button
            type="submit"
            ghost
            teal
            xs
            icon="i-lucide-check"
            :aria-label="t('CONVERSATION_SIDEBAR.MAGPIE_MEMORIES.SAVE')"
            :is-loading="savingId === memory.id"
            :disabled="!draft.trim()"
          />
          <Button
            type="button"
            ghost
            slate
            xs
            icon="i-lucide-x"
            :aria-label="t('CONVERSATION_SIDEBAR.MAGPIE_MEMORIES.CANCEL')"
            @click="editingId = null"
          />
        </form>
        <div
          v-else
          class="group flex items-start gap-2 px-2 py-1 rounded-lg hover:bg-n-alpha-1"
        >
          <span
            class="flex-1 min-w-0 py-1 text-body-main text-n-slate-12 break-words"
          >
            {{ memory.content }}
          </span>
          <span
            class="flex transition-opacity duration-150 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"
          >
            <Button
              ghost
              slate
              xs
              icon="i-lucide-pencil"
              :aria-label="t('CONVERSATION_SIDEBAR.MAGPIE_MEMORIES.EDIT')"
              @click="edit(memory)"
            />
            <Button
              ghost
              ruby
              xs
              icon="i-lucide-trash-2"
              :aria-label="t('CONVERSATION_SIDEBAR.MAGPIE_MEMORIES.DELETE')"
              :is-loading="savingId === memory.id"
              @click="remove(memory)"
            />
          </span>
        </div>
      </li>
    </ul>
  </div>
</template>
