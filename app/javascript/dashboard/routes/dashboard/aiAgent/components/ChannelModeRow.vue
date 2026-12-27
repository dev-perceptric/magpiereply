<script setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import ChannelOptions from './ChannelOptions.vue';
import MenuSelect from './MenuSelect.vue';
import { channelLogo } from '../constants/channelGroups';

const props = defineProps({
  inbox: { type: Object, required: true },
  // What the agent service keeps for this channel. Empty for one Magpie never touched.
  rules: { type: Object, default: () => ({}) },
  error: { type: String, default: '' },
  isSaving: { type: Boolean, default: false },
  readsVoiceNotes: { type: Boolean, default: false },
});

const emit = defineEmits(['change']);
const { t } = useI18n();
const MODES = ['off', 'draft', 'auto'];
const AUDIENCES = ['everyone', 'signed_in', 'visitors'];

const audienceOptions = AUDIENCES.map(value => ({
  value,
  label: t(`AI_AGENT.CHANNELS.AUDIENCES.${value.toUpperCase()}`),
}));
const mode = computed(() => props.rules.mode || 'off');
const audience = computed(() => props.rules.audience || 'everyone');
const isOpen = ref(false);
const logo = computed(() => channelLogo(props.inbox));
const isWebsite = computed(
  () => props.inbox.channel_type === 'Channel::WebWidget'
);
</script>

<template>
  <li class="flex flex-col gap-2 px-4 py-3">
    <div class="flex flex-wrap items-center gap-3">
      <span class="size-5 shrink-0" :class="logo" aria-hidden="true" />
      <div class="flex flex-col flex-1 min-w-40">
        <span class="text-body-main font-medium text-n-slate-12 text-pretty">{{
          inbox.name
        }}</span>
        <span class="text-label-small text-n-slate-10 text-pretty">
          {{ t(`AI_AGENT.CHANNELS.MODE_HINT.${mode.toUpperCase()}`) }}
        </span>
      </div>
      <div
        role="group"
        :aria-label="t('AI_AGENT.CHANNELS.MODE_LABEL', { inbox: inbox.name })"
        class="flex rounded-md outline outline-1 outline-n-weak overflow-hidden"
        :class="{ 'opacity-60': isSaving }"
      >
        <button
          v-for="option in MODES"
          :key="option"
          type="button"
          :aria-pressed="mode === option"
          :disabled="isSaving"
          class="w-20 h-8 text-body-main border-e border-n-weak last:border-e-0 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-n-teal-9 text-pretty"
          :class="
            mode === option
              ? 'bg-n-teal-3 text-n-teal-11 font-medium'
              : 'bg-n-solid-1 text-n-slate-11 hover:bg-n-alpha-2'
          "
          @click="mode !== option && emit('change', { mode: option })"
        >
          {{ t(`AI_AGENT.CHANNELS.MODES.${option.toUpperCase()}`) }}
        </button>
      </div>
      <MenuSelect
        :model-value="audience"
        :options="audienceOptions"
        :disabled="mode === 'off' || isSaving"
        :aria-label="
          t('AI_AGENT.CHANNELS.AUDIENCE_LABEL', { inbox: inbox.name })
        "
        @update:model-value="
          value => value !== audience && emit('change', { audience: value })
        "
      />
    </div>
    <p
      v-if="isWebsite && audience === 'signed_in'"
      class="text-body-main text-n-slate-11 text-pretty"
    >
      {{ t('AI_AGENT.CHANNELS.SIGNED_IN_HELP') }}
      <router-link
        :to="{ name: 'settings_inbox_show', params: { inboxId: inbox.id } }"
        class="text-n-teal-11"
      >
        {{ t('AI_AGENT.CHANNELS.INBOX_SETTINGS') }}
      </router-link>
    </p>
    <template v-if="mode !== 'off'">
      <button
        type="button"
        :aria-expanded="isOpen"
        class="flex items-center gap-1 w-fit text-body-main text-n-slate-11 hover:text-n-slate-12 rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-n-teal-9 text-pretty"
        @click="isOpen = !isOpen"
      >
        <span
          class="i-lucide-chevron-right size-4 transition-transform duration-150 rtl:rotate-180"
          :class="{ 'rotate-90 rtl:rotate-90': isOpen }"
          aria-hidden="true"
        />
        {{ t('AI_AGENT.CHANNELS.OPTIONS.TOGGLE') }}
      </button>
      <ChannelOptions
        v-if="isOpen"
        :inbox="inbox"
        :reads-voice-notes="readsVoiceNotes"
        :rules="rules"
        :is-saving="isSaving"
        @change="changes => emit('change', changes)"
      />
    </template>
    <p
      v-if="error"
      role="alert"
      class="text-body-main text-n-ruby-11 text-pretty"
    >
      {{ error }}
    </p>
  </li>
</template>
