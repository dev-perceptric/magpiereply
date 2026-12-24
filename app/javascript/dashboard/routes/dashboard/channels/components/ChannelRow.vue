<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from 'dashboard/components-next/button/Button.vue';
import ChannelIcon from 'dashboard/components-next/icon/ChannelIcon.vue';
import Label from 'dashboard/components-next/label/Label.vue';
import MenuSelect from '../../aiAgent/components/MenuSelect.vue';
import { CHANNEL_NAMES } from '../../aiAgent/constants/channels';
import { hostOf } from '../../aiAgent/helpers/websiteAddress';

const props = defineProps({
  inbox: { type: Object, required: true },
  // From channelStatus.
  status: { type: String, required: true },
  // Off, draft or auto. Empty on servers without the agent.
  mode: { type: String, default: '' },
  isSaving: { type: Boolean, default: false },
  error: { type: String, default: '' },
});
const emit = defineEmits(['changeMode']);
const { t } = useI18n();

const STATUS_COLORS = {
  ready: 'teal',
  not_seen: 'amber',
  unfinished: 'amber',
  no_sending: 'amber',
  sign_in: 'ruby',
};
// Where the button beside a problem goes.
const wizardStep = (kind, step) => ({
  name: 'channels_add',
  params: { kind, step },
  query: { inbox: props.inbox.id },
});
const settings = computed(() => ({
  name: 'settings_inbox_show',
  params: { inboxId: props.inbox.id },
}));
const fix = computed(
  () =>
    ({
      not_seen: wizardStep('website', 'install'),
      unfinished: wizardStep('email', 'mailbox'),
      no_sending: wizardStep('email', 'mailbox'),
      sign_in: settings.value,
    })[props.status]
);

const details = computed(() =>
  [
    CHANNEL_NAMES[props.inbox.channel_type],
    props.inbox.email ||
      hostOf(props.inbox.website_url) ||
      props.inbox.phone_number,
  ]
    .filter(text => text && text !== props.inbox.name)
    .join(' · ')
);
const modes = computed(() =>
  ['off', 'draft', 'auto'].map(value => ({
    value,
    label: t(`CHANNELS_PAGE.MODES.${value.toUpperCase()}`),
  }))
);
</script>

<template>
  <li data-test="channel" class="flex flex-col gap-2 px-4 py-3.5">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-2.5">
      <span
        class="grid rounded-lg place-content-center size-10 shrink-0 bg-n-alpha-2 text-n-slate-11"
      >
        <ChannelIcon :inbox="inbox" use-brand-icon class="size-5" />
      </span>
      <div class="flex flex-col flex-1 min-w-40">
        <span class="text-base font-medium truncate text-n-slate-12">
          {{ inbox.name }}
        </span>
        <span class="truncate text-body-main text-n-slate-11">
          {{ details }}
        </span>
      </div>
      <Label
        compact
        :color="STATUS_COLORS[status]"
        :label="t(`CHANNELS_PAGE.STATUS.${status.toUpperCase()}`)"
      />
      <Button
        v-if="fix"
        size="sm"
        color="teal"
        :label="t(`CHANNELS_PAGE.FIX.${status.toUpperCase()}`)"
        @click="$router.push(fix)"
      />
      <MenuSelect
        v-if="mode"
        :model-value="mode"
        :options="modes"
        :disabled="isSaving"
        :aria-label="t('CHANNELS_PAGE.MODE', { name: inbox.name })"
        @update:model-value="value => emit('changeMode', value)"
      />
      <Button
        size="sm"
        variant="ghost"
        color="slate"
        icon="i-lucide-settings"
        :aria-label="t('CHANNELS_PAGE.SETTINGS', { name: inbox.name })"
        :title="t('CHANNELS_PAGE.SETTINGS', { name: inbox.name })"
        @click="$router.push(settings)"
      />
    </div>
    <p
      v-if="error"
      role="alert"
      class="m-0 text-body-main text-n-ruby-11 text-pretty"
    >
      {{ error }}
    </p>
  </li>
</template>
