<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from 'dashboard/components-next/button/Button.vue';
import AnswerForm from './AnswerForm.vue';
import SectionTitle from './SectionTitle.vue';

// What only the team can settle, one question at a time.
const props = defineProps({
  questions: { type: Array, required: true },
  isSaving: { type: Boolean, default: false },
});
const emit = defineEmits(['save', 'skip']);
const { t } = useI18n();
const question = computed(() => props.questions[0]);
</script>

<template>
  <section class="flex flex-col gap-3">
    <SectionTitle
      icon="i-lucide-message-circle-question"
      :title="t('AI_AGENT.ANSWERS.OPEN')"
    >
      <span
        class="ms-auto text-label-small tabular-nums text-n-slate-11"
        data-test="left"
      >
        {{ t('AI_AGENT.ANSWERS.LEFT', { count: questions.length }) }}
      </span>
    </SectionTitle>
    <div
      :key="question.id"
      class="flex flex-col gap-4 p-4 rounded-xl bg-n-solid-1 outline outline-1 outline-n-weak animate-fade-in"
      data-test="ask"
    >
      <div class="flex flex-col gap-1">
        <span
          class="flex flex-wrap items-center gap-x-3 gap-y-1 text-label-small text-n-slate-11"
        >
          {{ question.topic }}
          <span v-if="question.asked" class="flex items-center gap-1">
            <span class="i-lucide-users size-3.5" aria-hidden="true" />
            {{
              t(
                'AI_AGENT.ANSWERS.ASKED',
                { count: question.asked },
                question.asked
              )
            }}
          </span>
        </span>
        <h3 class="m-0 text-heading-2 text-n-slate-12 text-pretty break-words">
          {{ question.question }}
        </h3>
      </div>
      <AnswerForm
        :answer="question"
        :is-saving="isSaving"
        @save="emit('save', question, $event)"
      >
        <template #actions>
          <Button
            type="button"
            variant="ghost"
            color="slate"
            size="sm"
            :label="t('AI_AGENT.ANSWERS.SKIP')"
            :disabled="isSaving"
            @click="emit('skip', question)"
          />
        </template>
      </AnswerForm>
    </div>
  </section>
</template>
