<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import MenuSelect from './MenuSelect.vue';
import { channelLogo } from '../constants/channelGroups';

const props = defineProps({
  inbox: { type: Object, required: true },
  mode: { type: String, required: true },
  audience: { type: String, default: 'everyone' },
  error: { type: String, default: '' },
  isSaving: { type: Boolean, default: false },
});

const emit = defineEmits(['change', 'changeAudience']);
const { t } = useI18n();
const MODES = ['off', 'draft', 'auto'];
const AUDIENCES = ['everyone', 'signed_in', 'visitors'];

const audienceOptions = AUDIENCES.map(value => ({
  value,
  label: t(`AI_AGENT.CHANNELS.AUDIENCES.${value.toUpperCase()}`),
}));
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
          @click="mode !== option && emit('change', option)"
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
          value => value !== audience && emit('changeAudience', value)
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
    <p
      v-if="error"
      role="alert"
      class="text-body-main text-n-ruby-11 text-pretty"
    >
      {{ error }}
    </p>
  </li>
</template>
