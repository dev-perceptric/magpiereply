<script setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from 'dashboard/components-next/button/Button.vue';
import AnswerForm from './AnswerForm.vue';
import AnswerSource from './AnswerSource.vue';

// A list of questions with their answers. A row opens in place to write or change its answer.
const props = defineProps({
  answers: { type: Array, required: true },
  isSaving: { type: Boolean, default: false },
  // Live lookups have no answer to write.
  readonly: { type: Boolean, default: false },
});
// `save` carries (answer, text, { test, done }), and done closes the row.
const emit = defineEmits(['save']);

const VISIBLE = 10;

const { t } = useI18n();
const showAll = ref(false);
const shown = computed(() =>
  showAll.value ? props.answers : props.answers.slice(0, VISIBLE)
);

const editingId = ref(null);
const close = () => {
  editingId.value = null;
};
</script>

<template>
  <div class="flex flex-col gap-2">
    <ul
      class="reset-base list-none flex flex-col p-0 m-0 divide-y divide-n-weak"
    >
      <li v-for="answer in shown" :key="answer.id" class="py-3">
        <div class="flex items-start gap-3">
          <div class="flex flex-col flex-1 min-w-0 gap-1">
            <span
              class="text-body-main font-medium text-n-slate-12 text-pretty break-words"
            >
              {{ answer.question }}
            </span>
            <span
              v-if="answer.answer && editingId !== answer.id"
              class="text-body-main text-n-slate-11 text-pretty break-words"
            >
              {{ answer.answer }}
            </span>
            <span
              v-if="answer.kind === 'answered'"
              class="inline-flex items-center gap-1.5 text-label-small text-n-slate-11"
            >
              <span
                class="i-lucide-user-round-check size-3.5 shrink-0 text-n-slate-10"
                aria-hidden="true"
              />
              {{ t('AI_AGENT.ANSWERS.TEAM') }}
            </span>
            <span
              v-if="answer.sources.length"
              class="flex flex-wrap gap-x-4 gap-y-1 min-w-0"
            >
              <AnswerSource
                v-for="source in answer.sources"
                :key="`${source.title}-${source.url}`"
                :source="source"
              />
            </span>
          </div>
          <Button
            v-if="!readonly && editingId !== answer.id"
            :icon="answer.answer ? 'i-lucide-pencil' : 'i-lucide-plus'"
            :label="answer.answer ? '' : t('AI_AGENT.ANSWERS.ADD')"
            :aria-label="
              t(
                answer.answer
                  ? 'AI_AGENT.ANSWERS.EDIT'
                  : 'AI_AGENT.ANSWERS.ADD_TO',
                { question: answer.question }
              )
            "
            variant="ghost"
            color="slate"
            size="sm"
            class="-my-1"
            @click="editingId = answer.id"
          />
        </div>
        <AnswerForm
          v-if="editingId === answer.id"
          class="mt-3"
          :answer="answer"
          :is-saving="isSaving"
          @save="
            (text, test) => emit('save', answer, text, { test, done: close })
          "
        >
          <template #actions>
            <Button
              type="button"
              variant="ghost"
              color="slate"
              size="sm"
              :label="t('AI_AGENT.ANSWERS.CANCEL')"
              @click="close"
            />
          </template>
        </AnswerForm>
      </li>
    </ul>
    <div v-if="!showAll && answers.length > VISIBLE">
      <Button
        :label="t('AI_AGENT.ANSWERS.SHOW_ALL')"
        size="sm"
        variant="ghost"
        color="slate"
        @click="showAll = true"
      />
    </div>
  </div>
</template>
