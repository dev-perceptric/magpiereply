<script setup>
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from 'dashboard/components-next/button/Button.vue';
import Checkbox from 'dashboard/components-next/checkbox/Checkbox.vue';
import TextArea from 'dashboard/components-next/textarea/TextArea.vue';
import { MAX_ANSWER } from '../constants/limits';
import AnswerSource from './AnswerSource.vue';

// One question's answer. Picking a suggestion fills the box, so it can still be changed before it's saved.
const props = defineProps({
  answer: { type: Object, required: true },
  isSaving: { type: Boolean, default: false },
});
// `save` carries the text, and whether to keep the question as a test too.
const emit = defineEmits(['save']);
const { t } = useI18n();

const text = ref(props.answer.answer);
// Something Magpie got wrong once is worth testing from now on.
const isTest = ref(props.answer.wrong);
const save = () => {
  const value = text.value.trim();
  if (value) emit('save', value, isTest.value);
};
</script>

<template>
  <form class="flex flex-col gap-3" @submit.prevent="save">
    <ul
      v-if="answer.options.length"
      :aria-label="t('AI_AGENT.ANSWERS.OPTIONS')"
      class="reset-base list-none flex flex-col gap-2 p-0 m-0"
    >
      <li
        v-for="option in answer.options"
        :key="option.answer"
        class="flex flex-col gap-1.5 px-3 py-2.5 rounded-lg border transition-colors duration-150"
        :class="
          text === option.answer
            ? 'border-n-teal-9 bg-n-teal-2'
            : 'border-n-weak hover:bg-n-alpha-1'
        "
      >
        <button
          type="button"
          class="flex items-start gap-2 p-0 text-start text-body-main text-n-slate-12 text-pretty rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-n-teal-9"
          :aria-pressed="text === option.answer"
          @click="text = option.answer"
        >
          <span
            class="size-4 mt-0.5 shrink-0"
            :class="
              text === option.answer
                ? 'i-lucide-circle-check text-n-teal-10'
                : 'i-lucide-circle text-n-slate-9'
            "
            aria-hidden="true"
          />
          {{ option.answer }}
        </button>
        <AnswerSource :source="option" class="ms-6" />
      </li>
    </ul>
    <TextArea
      v-model="text"
      :aria-label="t('AI_AGENT.ANSWERS.ANSWER')"
      :placeholder="t('AI_AGENT.ANSWERS.ANSWER')"
      :max-length="MAX_ANSWER"
      auto-height
    />
    <label
      v-if="answer.wrong"
      class="flex items-center gap-2 text-body-main text-n-slate-12 cursor-pointer w-fit"
    >
      <Checkbox v-model="isTest" />
      {{ t('AI_AGENT.ANSWERS.KEEP_AS_TEST') }}
    </label>
    <div class="flex items-center gap-2">
      <Button
        type="submit"
        color="teal"
        size="sm"
        :label="t('AI_AGENT.ANSWERS.SAVE')"
        :disabled="!text.trim()"
        :is-loading="isSaving"
      />
      <slot name="actions" />
    </div>
  </form>
</template>
