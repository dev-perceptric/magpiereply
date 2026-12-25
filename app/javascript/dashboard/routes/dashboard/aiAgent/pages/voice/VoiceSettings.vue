<script setup>
import { computed, inject } from 'vue';
import { useI18n } from 'vue-i18n';
import Switch from 'dashboard/components-next/switch/Switch.vue';
import TextArea from 'dashboard/components-next/textarea/TextArea.vue';
import AgentPageHeader from '../../components/AgentPageHeader.vue';
import FieldLabel from '../../components/FieldLabel.vue';
import MenuSelect from '../../components/MenuSelect.vue';
import SectionTitle from '../../components/SectionTitle.vue';
import VoiceAction from '../../components/voice/VoiceAction.vue';
import VoiceSlider from '../../components/voice/VoiceSlider.vue';

const DEFAULTS = { checkIn: 10, temperature: 0.4, tokens: 400 };

const { t } = useI18n();
const { draft, options } = inject('voiceAgent');
const limits = computed(() => options.value.limits);
const maxGuidance = computed(() => options.value.max.guidance);

const seconds = value => t('AI_AGENT.VOICE.SETTINGS.SECONDS', { count: value });
const choices = (group, values) =>
  values.map(value => ({
    value,
    label: t(
      `AI_AGENT.VOICE.SETTINGS.${group}.${value.toUpperCase().replaceAll('-', '_')}`
    ),
  }));
const noiseOptions = computed(() =>
  choices('NOISE_OPTIONS', ['auto', 'max', 'off'])
);
const hearingOptions = computed(() =>
  choices('HEARING_OPTIONS', ['auto', 'ink-2', 'ink-preview', 'original'])
);
const modelOptions = computed(() =>
  options.value.models.map(({ id, name }) => ({ value: id, label: name }))
);
const hasTemperature = computed(
  () =>
    !options.value.models.find(({ id }) => id === draft.value.model.id)
      ?.fixed_temperature
);
const pickModel = () => {
  if (!hasTemperature.value) draft.value.model.temperature = null;
};
const switches = computed(() => [
  {
    key: 'fallback',
    icon: 'i-lucide-life-buoy',
    on: draft.value.model.fallback,
    set: on => {
      draft.value.model.fallback = on;
    },
  },
  {
    key: 'early_reply',
    icon: 'i-lucide-zap',
    on: draft.value.early_reply,
    set: on => {
      draft.value.early_reply = on;
    },
  },
  {
    key: 'prompt_optimization',
    icon: 'i-lucide-wand-sparkles',
    on: draft.value.prompt_optimization,
    set: on => {
      draft.value.prompt_optimization = on;
    },
  },
]);
</script>

<template>
  <div class="flex flex-col gap-8 max-w-3xl">
    <AgentPageHeader :title="t('AI_AGENT.NAV.CALL_SETTINGS')" />

    <section class="flex flex-col gap-4">
      <SectionTitle
        icon="i-lucide-timer"
        :title="t('AI_AGENT.VOICE.SETTINGS.SILENCE')"
      />
      <VoiceSlider
        v-model="draft.silence.check_in"
        icon="i-lucide-message-circle-question"
        :label="t('AI_AGENT.VOICE.SETTINGS.CHECK_IN')"
        :hint="t('AI_AGENT.VOICE.SETTINGS.CHECK_IN_HINT')"
        :range="limits.checkIn"
        :format="seconds"
        :start-at="DEFAULTS.checkIn"
      />
      <VoiceSlider
        v-model="draft.silence.hang_up"
        icon="i-lucide-phone-off"
        :label="t('AI_AGENT.VOICE.SETTINGS.HANG_UP')"
        :hint="t('AI_AGENT.VOICE.SETTINGS.HANG_UP_HINT')"
        :range="limits.hangUp"
        :format="seconds"
      />
    </section>

    <VoiceAction
      v-model="draft.ending"
      icon="i-lucide-phone-off"
      :title="t('AI_AGENT.VOICE.SETTINGS.ENDING')"
      :max-guidance="maxGuidance"
    />
    <VoiceAction
      v-model="draft.pause"
      icon="i-lucide-pause"
      :title="t('AI_AGENT.VOICE.SETTINGS.PAUSE')"
      :max-guidance="maxGuidance"
    >
      <VoiceSlider
        v-model="draft.pause.seconds"
        icon="i-lucide-timer"
        :label="t('AI_AGENT.VOICE.SETTINGS.PAUSE_LENGTH')"
        :range="limits.pause"
        :format="seconds"
      />
    </VoiceAction>
    <VoiceAction
      v-model="draft.keypad"
      icon="i-lucide-grip"
      :title="t('AI_AGENT.VOICE.SETTINGS.KEYPAD')"
      :max-guidance="maxGuidance"
    />
    <VoiceAction
      v-model="draft.voicemail"
      icon="i-lucide-voicemail"
      :title="t('AI_AGENT.VOICE.SETTINGS.VOICEMAIL')"
      :max-guidance="maxGuidance"
    >
      <div>
        <FieldLabel
          for="voicemail-message"
          icon="i-lucide-quote"
          :label="t('AI_AGENT.VOICE.SETTINGS.VOICEMAIL_MESSAGE')"
          :hint="t('AI_AGENT.VOICE.AGENT.OPENING_HINT')"
        />
        <TextArea
          id="voicemail-message"
          v-model="draft.voicemail.message"
          auto-height
          :max-length="options.max.statement"
        />
      </div>
    </VoiceAction>

    <section class="flex flex-col gap-4">
      <SectionTitle
        icon="i-lucide-ear"
        :title="t('AI_AGENT.VOICE.SETTINGS.LISTENING')"
      />
      <div class="grid gap-4 md:grid-cols-2">
        <div>
          <FieldLabel
            for="voice-noise"
            icon="i-lucide-audio-waveform"
            :label="t('AI_AGENT.VOICE.SETTINGS.NOISE')"
          />
          <MenuSelect
            id="voice-noise"
            v-model="draft.noise"
            name="noise"
            block
            :options="noiseOptions"
          />
        </div>
        <div>
          <FieldLabel
            for="voice-hearing"
            icon="i-lucide-cpu"
            :label="t('AI_AGENT.VOICE.SETTINGS.HEARING')"
          />
          <MenuSelect
            id="voice-hearing"
            v-model="draft.hearing"
            name="hearing"
            block
            :options="hearingOptions"
          />
        </div>
      </div>
    </section>

    <section class="flex flex-col gap-4">
      <SectionTitle
        icon="i-lucide-brain"
        :title="t('AI_AGENT.VOICE.SETTINGS.MODEL')"
      />
      <div>
        <FieldLabel
          for="voice-model"
          icon="i-lucide-cpu"
          :label="t('AI_AGENT.VOICE.SETTINGS.LANGUAGE_MODEL')"
        />
        <MenuSelect
          id="voice-model"
          v-model="draft.model.id"
          name="model"
          :options="modelOptions"
          @change="pickModel"
        />
      </div>
      <VoiceSlider
        v-if="hasTemperature"
        v-model="draft.model.temperature"
        icon="i-lucide-thermometer"
        :label="t('AI_AGENT.VOICE.SETTINGS.TEMPERATURE')"
        :hint="t('AI_AGENT.VOICE.SETTINGS.TEMPERATURE_HINT')"
        :range="[0, 1]"
        :step="0.1"
        :start-at="DEFAULTS.temperature"
      />
      <VoiceSlider
        v-model="draft.model.tokens"
        icon="i-lucide-text"
        :label="t('AI_AGENT.VOICE.SETTINGS.TOKENS')"
        :hint="t('AI_AGENT.VOICE.SETTINGS.TOKENS_HINT')"
        :range="limits.tokens"
        :start-at="DEFAULTS.tokens"
      />
      <div
        v-for="item in switches"
        :key="item.key"
        class="flex items-center gap-2"
      >
        <FieldLabel
          class="flex-1 !mb-0"
          :icon="item.icon"
          :label="t(`AI_AGENT.VOICE.SETTINGS.${item.key.toUpperCase()}`)"
          :hint="t(`AI_AGENT.VOICE.SETTINGS.${item.key.toUpperCase()}_HINT`)"
        />
        <Switch
          color="teal"
          :model-value="item.on"
          :aria-label="t(`AI_AGENT.VOICE.SETTINGS.${item.key.toUpperCase()}`)"
          @update:model-value="item.set"
        />
      </div>
    </section>
  </div>
</template>
