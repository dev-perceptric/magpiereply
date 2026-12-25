<script setup>
import { computed, inject } from 'vue';
import { useI18n } from 'vue-i18n';
import Input from 'dashboard/components-next/input/Input.vue';
import Switch from 'dashboard/components-next/switch/Switch.vue';
import TextArea from 'dashboard/components-next/textarea/TextArea.vue';
import AgentPageHeader from '../../components/AgentPageHeader.vue';
import FieldLabel from '../../components/FieldLabel.vue';
import MenuSelect from '../../components/MenuSelect.vue';
import SectionTitle from '../../components/SectionTitle.vue';

const { t } = useI18n();
const { draft, options } = inject('voiceAgent');
const max = computed(() => options.value.max);

const timezones = Intl.supportedValuesOf('timeZone');
const timezoneOptions = computed(() =>
  [...new Set([...timezones, 'UTC', draft.value.timezone])].map(value => ({
    value,
    label: value.replaceAll('_', ' '),
  }))
);
const choices = (group, values) =>
  values.map(value => ({
    value,
    label: t(`AI_AGENT.VOICE.AGENT.${group}.${value.toUpperCase()}`),
  }));
const speakerOptions = computed(() => choices('SPEAKERS', ['agent', 'caller']));
const interruptionOptions = computed(() =>
  choices('INTERRUPTION_OPTIONS', ['auto', 'allow', 'ignore', 'respond_after'])
);
const lengthOptions = computed(() =>
  choices('LENGTHS', ['short', 'normal', 'detailed'])
);
</script>

<template>
  <div class="flex flex-col gap-8 max-w-3xl">
    <AgentPageHeader :title="t('AI_AGENT.NAV.AGENT')" />

    <section class="flex flex-col gap-4">
      <SectionTitle
        icon="i-lucide-id-card"
        :title="t('AI_AGENT.VOICE.AGENT.IDENTITY')"
      />
      <div class="grid gap-4 md:grid-cols-2">
        <div>
          <FieldLabel
            for="voice-name"
            icon="i-lucide-user-round"
            :label="t('AI_AGENT.VOICE.AGENT.NAME')"
            :hint="t('AI_AGENT.VOICE.AGENT.NAME_HINT')"
          />
          <Input id="voice-name" v-model="draft.name" />
        </div>
        <div>
          <FieldLabel
            for="voice-business"
            icon="i-lucide-building-2"
            :label="t('AI_AGENT.VOICE.AGENT.BUSINESS')"
            :hint="t('AI_AGENT.VOICE.AGENT.BUSINESS_HINT')"
          />
          <Input id="voice-business" v-model="draft.business" />
        </div>
      </div>
      <div>
        <FieldLabel
          for="voice-job"
          icon="i-lucide-briefcase"
          :label="t('AI_AGENT.VOICE.AGENT.JOB')"
          :hint="t('AI_AGENT.VOICE.AGENT.JOB_HINT')"
        />
        <TextArea
          id="voice-job"
          v-model="draft.job"
          auto-height
          :max-length="max.job"
        />
      </div>
      <div>
        <FieldLabel
          for="voice-timezone"
          icon="i-lucide-clock"
          :label="t('AI_AGENT.VOICE.AGENT.TIMEZONE')"
          :hint="t('AI_AGENT.VOICE.AGENT.TIMEZONE_HINT')"
        />
        <MenuSelect
          id="voice-timezone"
          v-model="draft.timezone"
          name="timezone"
          :options="timezoneOptions"
        />
      </div>
    </section>

    <section class="flex flex-col gap-4">
      <SectionTitle
        icon="i-lucide-message-circle"
        :title="t('AI_AGENT.VOICE.AGENT.GREETING')"
      />
      <div>
        <FieldLabel
          for="voice-greeting"
          icon="i-lucide-quote"
          :label="t('AI_AGENT.VOICE.AGENT.OPENING')"
          :hint="t('AI_AGENT.VOICE.AGENT.OPENING_HINT')"
        />
        <TextArea
          id="voice-greeting"
          v-model="draft.greeting"
          auto-height
          :max-length="max.greeting"
        />
      </div>
      <div class="grid gap-4 md:grid-cols-2">
        <div>
          <FieldLabel
            for="voice-speaker"
            icon="i-lucide-mic"
            :label="t('AI_AGENT.VOICE.AGENT.FIRST_SPEAKER')"
          />
          <MenuSelect
            id="voice-speaker"
            v-model="draft.first_speaker"
            name="first-speaker"
            block
            :options="speakerOptions"
          />
        </div>
        <div>
          <FieldLabel
            for="voice-interruptions"
            icon="i-lucide-hand"
            :label="t('AI_AGENT.VOICE.AGENT.INTERRUPTIONS')"
            :hint="t('AI_AGENT.VOICE.AGENT.INTERRUPTIONS_HINT')"
          />
          <MenuSelect
            id="voice-interruptions"
            v-model="draft.interruptions"
            name="interruptions"
            block
            :options="interruptionOptions"
          />
        </div>
      </div>
      <div class="flex flex-col gap-2">
        <div class="flex items-center gap-2">
          <FieldLabel
            for="voice-notice"
            class="flex-1 !mb-0"
            icon="i-lucide-circle-dot"
            :label="t('AI_AGENT.VOICE.AGENT.NOTICE')"
            :hint="t('AI_AGENT.VOICE.AGENT.NOTICE_HINT')"
          />
          <Switch
            v-model="draft.notice.on"
            color="teal"
            :aria-label="t('AI_AGENT.VOICE.AGENT.NOTICE')"
          />
        </div>
        <Input
          v-if="draft.notice.on"
          id="voice-notice"
          v-model="draft.notice.text"
          :placeholder="t('AI_AGENT.VOICE.AGENT.NOTICE_PLACEHOLDER')"
        />
      </div>
    </section>

    <section class="flex flex-col gap-4">
      <SectionTitle
        icon="i-lucide-compass"
        :title="t('AI_AGENT.VOICE.AGENT.ANSWERS')"
      />
      <div>
        <FieldLabel
          for="voice-instructions"
          icon="i-lucide-scroll-text"
          :label="t('AI_AGENT.VOICE.AGENT.INSTRUCTIONS')"
          :hint="t('AI_AGENT.VOICE.AGENT.INSTRUCTIONS_HINT')"
        />
        <TextArea
          id="voice-instructions"
          v-model="draft.instructions"
          auto-height
          min-height="10rem"
          max-height="32rem"
          :max-length="max.instructions"
        />
      </div>
      <div>
        <FieldLabel
          for="voice-length"
          icon="i-lucide-text"
          :label="t('AI_AGENT.VOICE.AGENT.LENGTH')"
        />
        <MenuSelect
          id="voice-length"
          v-model="draft.reply_length"
          name="reply-length"
          :options="lengthOptions"
        />
      </div>
    </section>
  </div>
</template>
