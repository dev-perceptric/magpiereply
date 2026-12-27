<script setup>
// How Magpie works on one channel. A choice saves right away; text saves with its button.
import { computed, useId } from 'vue';
import { useI18n } from 'vue-i18n';
import Switch from 'dashboard/components-next/switch/Switch.vue';
import FieldLabel from './FieldLabel.vue';
import MenuSelect from './MenuSelect.vue';
import SavedTextArea from './SavedTextArea.vue';
import { MAX_CUSTOMER_MESSAGE } from '../constants/limits';

const props = defineProps({
  inbox: { type: Object, required: true },
  rules: { type: Object, required: true },
  isSaving: { type: Boolean, default: false },
  readsVoiceNotes: { type: Boolean, default: false },
});
const emit = defineEmits(['change']);
const { t } = useI18n();

const HOURS = ['anytime', 'business_hours', 'after_hours'];
const REPLY_LIMITS = [2, 3, 4, 5, 6, 8, 10];
const QUIET_MINUTES = [10, 30, 60, 180, 720, 1440];
const MINUTES_PER_HOUR = 60;
const QUIET_OFF = 0;

const hoursId = useId();
const repliesId = useId();
const quietId = useId();

const waitLabel = minutes =>
  minutes < MINUTES_PER_HOUR
    ? t('AI_AGENT.CHANNELS.OPTIONS.QUIET_MINUTES', minutes)
    : t('AI_AGENT.CHANNELS.OPTIONS.QUIET_HOURS', minutes / MINUTES_PER_HOUR);

const hoursOptions = HOURS.map(value => ({
  value,
  label: t(`AI_AGENT.CHANNELS.OPTIONS.HOURS_VALUES.${value.toUpperCase()}`),
}));
const replyOptions = REPLY_LIMITS.map(value => ({
  value,
  label: t('AI_AGENT.CHANNELS.OPTIONS.REPLIES', value),
}));
const quietOptions = [
  { value: QUIET_OFF, label: t('AI_AGENT.CHANNELS.OPTIONS.QUIET_OFF') },
  ...QUIET_MINUTES.map(value => ({ value, label: waitLabel(value) })),
];

const isAuto = computed(() => props.rules.mode === 'auto');
const hasNoHours = computed(
  () => props.rules.hours !== 'anytime' && !props.inbox.working_hours_enabled
);
const checksQuiet = computed(() => props.rules.quiet_action === 'review');
const quietValue = computed(() =>
  checksQuiet.value ? props.rules.quiet_minutes : QUIET_OFF
);
// How answers sent by Magpie look to the customer.
const lookSwitches = computed(() => [
  { key: 'hold_templates', icon: 'i-lucide-message-circle-off' },
  ...(props.inbox.channel_type === 'Channel::WebWidget'
    ? [
        { key: 'ai_label', icon: 'i-lucide-tag' },
        { key: 'show_sources', icon: 'i-lucide-book-open' },
      ]
    : []),
]);
const switches = computed(() => [
  { key: 'read_pictures', icon: 'i-lucide-image' },
  ...(props.readsVoiceNotes
    ? [{ key: 'read_voice_notes', icon: 'i-lucide-mic' }]
    : []),
  ...(isAuto.value ? lookSwitches.value : []),
]);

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
          :for="hoursId"
          icon="i-lucide-clock"
          :label="t('AI_AGENT.CHANNELS.OPTIONS.HOURS')"
          :hint="t('AI_AGENT.CHANNELS.OPTIONS.HOURS_HINT')"
        />
        <MenuSelect
          :id="hoursId"
          name="hours"
          :model-value="rules.hours"
          :options="hoursOptions"
          :disabled="isSaving"
          @change="value => emit('change', { hours: value })"
        />
      </div>
      <div v-if="isAuto">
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
      <div v-if="isAuto">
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
    <p
      v-if="hasNoHours"
      data-test="no-hours"
      class="text-body-main text-n-amber-11 text-pretty"
    >
      {{ t('AI_AGENT.CHANNELS.OPTIONS.NO_HOURS') }}
      <router-link
        :to="{ name: 'settings_inbox_show', params: { inboxId: inbox.id } }"
        class="text-n-teal-11"
      >
        {{ t('AI_AGENT.CHANNELS.INBOX_SETTINGS') }}
      </router-link>
    </p>
    <template v-if="isAuto">
      <SavedTextArea
        v-if="checksQuiet"
        data-test="quiet-message"
        :saved="rules.quiet_message"
        icon="i-lucide-message-square-text"
        :label="t('AI_AGENT.CHANNELS.OPTIONS.QUIET_MESSAGE')"
        :hint="t('AI_AGENT.CHANNELS.OPTIONS.QUIET_MESSAGE_HINT')"
        :placeholder="t('AI_AGENT.CHANNELS.OPTIONS.QUIET_MESSAGE_PLACEHOLDER')"
        :max-length="MAX_CUSTOMER_MESSAGE"
        :is-saving="isSaving"
        @save="text => emit('change', { quiet_message: text })"
      />
      <SavedTextArea
        data-test="handoff-message"
        :saved="rules.handoff_message"
        icon="i-lucide-hand-helping"
        :label="t('AI_AGENT.CHANNELS.OPTIONS.HANDOFF_MESSAGE')"
        :hint="t('AI_AGENT.CHANNELS.OPTIONS.HANDOFF_MESSAGE_HINT')"
        :placeholder="
          t('AI_AGENT.CHANNELS.OPTIONS.HANDOFF_MESSAGE_PLACEHOLDER')
        "
        :max-length="MAX_CUSTOMER_MESSAGE"
        :is-saving="isSaving"
        @save="text => emit('change', { handoff_message: text })"
      />
    </template>
    <div
      v-for="item in switches"
      :key="item.key"
      :data-test="item.key"
      class="flex items-center justify-between gap-3"
    >
      <FieldLabel
        class="!mb-0"
        :icon="item.icon"
        :label="t(`AI_AGENT.CHANNELS.OPTIONS.${item.key.toUpperCase()}`)"
        :hint="t(`AI_AGENT.CHANNELS.OPTIONS.${item.key.toUpperCase()}_HINT`)"
      />
      <Switch
        color="teal"
        :model-value="rules[item.key]"
        :disabled="isSaving"
        :aria-label="t(`AI_AGENT.CHANNELS.OPTIONS.${item.key.toUpperCase()}`)"
        @update:model-value="value => emit('change', { [item.key]: value })"
      />
    </div>
    <p
      v-if="rules.read_pictures"
      data-test="pictures-warning"
      class="text-body-main text-n-amber-11 text-pretty"
    >
      {{ t('AI_AGENT.CHANNELS.OPTIONS.PICTURES_WARNING') }}
    </p>
  </div>
</template>
