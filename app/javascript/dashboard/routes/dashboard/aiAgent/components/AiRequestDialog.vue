<script setup>
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from 'dashboard/components-next/button/Button.vue';
import Dialog from 'dashboard/components-next/dialog/Dialog.vue';
import Label from 'dashboard/components-next/label/Label.vue';
import Spinner from 'dashboard/components-next/spinner/Spinner.vue';
import TextArea from 'dashboard/components-next/textarea/TextArea.vue';
import { useAiRequest } from '../composables/useAiRequest';
import {
  DRAFT_POLL_LIMIT_MS,
  DRAFT_POLL_MS,
  MAX_REQUEST,
} from '../constants/drafting';
import ChangeReview from './ChangeReview.vue';

// Say what you want, wait while Magpie drafts it, then keep or drop the drafts, all in one dialog.
// Draft with AI and Ask AI are both this.
const props = defineProps({
  title: { type: String, required: true },
  label: { type: String, required: true },
  submitLabel: { type: String, required: true },
  submitIcon: { type: String, required: true },
  waitingText: { type: String, required: true },
  // A line that stays at the bottom through every step.
  note: { type: String, default: '' },
  initialText: { type: String, default: '' },
  isTextRequired: { type: Boolean, default: false },
  // The API call to make with the words, answering with the new set.
  send: { type: Function, required: true },
});
const emit = defineEmits(['close']);
const { t } = useI18n();

const dialog = ref(null);
const text = ref(props.initialText);
const request = useAiRequest({
  intervalMs: DRAFT_POLL_MS,
  limitMs: DRAFT_POLL_LIMIT_MS,
});
const {
  set,
  changes,
  pending,
  working,
  failed,
  usage,
  problem,
  isStarting,
  changeErrors,
  saving,
} = request;

const isDone = computed(() => set.value?.status === 'ready');
const isAsking = computed(() => !working.value && !isDone.value);
const canSend = computed(
  () =>
    text.value.length <= MAX_REQUEST &&
    (!props.isTextRequired || text.value.trim() !== '')
);
const requestsLeft = computed(() =>
  Math.max(usage.value.requests_limit - usage.value.requests_used, 0)
);
const removals = computed(
  () => pending.value.filter(change => change.op === 'remove').length
);

// The whole dialog is a form, so Enter can land here from any step.
const submit = () => {
  if (!isAsking.value || !canSend.value || isStarting.value) return;
  request.start(() => props.send(text.value.trim()));
};

onMounted(() => dialog.value?.open());
</script>

<template>
  <Dialog
    ref="dialog"
    :title="title"
    width="2xl"
    overflow-y-auto
    @confirm="submit"
    @close="emit('close')"
  >
    <div class="flex flex-col gap-4">
      <slot name="context" />
      <p
        v-if="problem"
        role="alert"
        class="m-0 text-body-main text-n-ruby-11 text-pretty"
      >
        {{ problem }}
      </p>
      <template v-if="isAsking">
        <TextArea
          id="ai-request"
          v-model="text"
          :label="label"
          :max-length="MAX_REQUEST"
          show-character-count
          auto-height
          autofocus
        />
        <slot name="options" />
      </template>
      <p
        v-else-if="working"
        role="status"
        class="flex items-center gap-2 m-0 text-body-main text-n-slate-11 text-pretty"
      >
        <Spinner :size="16" />
        {{ waitingText }}
      </p>
      <p
        v-else-if="!changes.length"
        class="m-0 text-body-main text-n-slate-11 text-pretty"
      >
        {{ t('AI_AGENT.REVIEW.EMPTY') }}
      </p>
      <template v-else>
        <Label
          v-if="removals"
          :label="t('AI_AGENT.DRAFTING.REMOVES', { count: removals }, removals)"
          color="ruby"
          class="self-start"
        />
        <ChangeReview
          compact
          :changes="changes"
          :change-errors="changeErrors"
          :saving="saving"
          @keep="request.keep"
          @drop="request.drop"
          @keep-all="request.keepAll()"
          @drop-all="request.dropAll()"
        />
      </template>
    </div>
    <template #footer>
      <div class="flex flex-col gap-3">
        <div class="flex flex-wrap items-center justify-end gap-2">
          <span
            v-if="isAsking && usage"
            class="flex-1 text-label-small text-n-slate-11 text-pretty"
          >
            {{ t('AI_AGENT.DRAFTING.LEFT', { n: requestsLeft }, requestsLeft) }}
          </span>
          <Button
            type="button"
            variant="faded"
            color="slate"
            :label="t('AI_AGENT.DRAFTING.CLOSE')"
            @click="dialog?.close()"
          />
          <Button
            v-if="isAsking"
            type="submit"
            color="teal"
            :icon="failed ? 'i-lucide-refresh-cw' : submitIcon"
            :label="failed ? t('AI_AGENT.DRAFTING.TRY_AGAIN') : submitLabel"
            :disabled="!canSend"
            :is-loading="isStarting"
          />
        </div>
        <p v-if="note" class="m-0 text-label-small text-n-slate-11 text-pretty">
          {{ note }}
        </p>
      </div>
    </template>
  </Dialog>
</template>
