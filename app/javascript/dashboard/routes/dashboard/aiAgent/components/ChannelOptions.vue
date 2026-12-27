<script setup>
// How Magpie works on one channel once it answers on its own. A choice saves right away; text saves with its button.
import { computed, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from 'dashboard/components-next/button/Button.vue';
import TextArea from 'dashboard/components-next/textarea/TextArea.vue';
import FieldLabel from './FieldLabel.vue';
import MenuSelect from './MenuSelect.vue';
import { MAX_CLOSING_MESSAGE } from '../constants/limits';

const props = defineProps({
  rules: { type: Object, required: true },
  isSaving: { type: Boolean, default: false },
});
const emit = defineEmits(['change']);
const { t } = useI18n();

const REPLY_LIMITS = [2, 3, 4, 5, 6, 8, 10];
const QUIET_MINUTES = [10, 30, 60, 180, 720, 1440];
const MINUTES_PER_HOUR = 60;
const QUIET_OFF = 0;

const repliesId = useId();
const quietId = useId();
const messageId = useId();

const waitLabel = minutes =>
  minutes < MINUTES_PER_HOUR
    ? t('AI_AGENT.CHANNELS.OPTIONS.QUIET_MINUTES', minutes)
    : t('AI_AGENT.CHANNELS.OPTIONS.QUIET_HOURS', minutes / MINUTES_PER_HOUR);

const replyOptions = REPLY_LIMITS.map(value => ({
  value,
  label: t('AI_AGENT.CHANNELS.OPTIONS.REPLIES', value),
}));
const quietOptions = [
  { value: QUIET_OFF, label: t('AI_AGENT.CHANNELS.OPTIONS.QUIET_OFF') },
  ...QUIET_MINUTES.map(value => ({ value, label: waitLabel(value) })),
];

const checksQuiet = computed(() => props.rules.quiet_action === 'review');
const quietValue = computed(() =>
  checksQuiet.value ? props.rules.quiet_minutes : QUIET_OFF
);
const message = ref(props.rules.quiet_message || '');
watch(
  () => props.rules.quiet_message,
  saved => {
    message.value = saved || '';
  }
);
const hasNewMessage = computed(
  () => message.value.trim() !== (props.rules.quiet_message || '')
);

const changeQuiet = minutes =>
  emit(
    'change',
    minutes === QUIET_OFF
      ? { quiet_action: 'off' }
      : { quiet_action: 'review', quiet_minutes: minutes }
  );
</script>

<template>
  <div class="flex flex-col gap-4 ps-5 animate-fade-in">
    <div class="flex flex-wrap gap-4">
      <div>
        <FieldLabel
          :for="repliesId"
          icon="i-lucide-messages-square"
          :label="t('AI_AGENT.CHANNELS.OPTIONS.MAX_REPLIES')"
          :hint="t('AI_AGENT.CHANNELS.OPTIONS.MAX_REPLIES_HINT')"
        />
        <MenuSelect
          :id="repliesId"
          name="max_replies"
          :model-value="rules.max_replies"
          :options="replyOptions"
          :disabled="isSaving"
          @change="value => emit('change', { max_replies: value })"
        />
      </div>
      <div>
        <FieldLabel
          :for="quietId"
          icon="i-lucide-hourglass"
          :label="t('AI_AGENT.CHANNELS.OPTIONS.QUIET')"
          :hint="t('AI_AGENT.CHANNELS.OPTIONS.QUIET_HINT')"
        />
        <MenuSelect
          :id="quietId"
          name="quiet"
          :model-value="quietValue"
          :options="quietOptions"
          :disabled="isSaving"
          @change="changeQuiet"
        />
      </div>
    </div>
    <div v-if="checksQuiet">
      <FieldLabel
        :for="messageId"
        icon="i-lucide-message-square-text"
        :label="t('AI_AGENT.CHANNELS.OPTIONS.QUIET_MESSAGE')"
        :hint="t('AI_AGENT.CHANNELS.OPTIONS.QUIET_MESSAGE_HINT')"
      />
      <TextArea
        :id="messageId"
        v-model="message"
        :placeholder="t('AI_AGENT.CHANNELS.OPTIONS.QUIET_MESSAGE_PLACEHOLDER')"
        :max-length="MAX_CLOSING_MESSAGE"
        auto-height
      />
      <Button
        v-if="hasNewMessage"
        color="teal"
        size="sm"
        class="mt-2"
        :label="t('AI_AGENT.CHANNELS.OPTIONS.SAVE')"
        :is-loading="isSaving"
        @click="emit('change', { quiet_message: message.trim() })"
      />
    </div>
  </div>
</template>
