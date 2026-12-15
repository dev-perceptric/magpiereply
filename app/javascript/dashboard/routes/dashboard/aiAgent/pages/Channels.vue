<script setup>
import { computed, inject, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useMapGetter } from 'dashboard/composables/store';
import aiAgentAPI from 'dashboard/api/aiAgent';
import ChannelModeRow from '../components/ChannelModeRow.vue';

const { t } = useI18n();
const { agent, reload } = inject('aiAgent');
const inboxes = useMapGetter('inboxes/getInboxes');

// What each inbox is set to now; an inbox Magpie never touched is off.
const modes = ref(
  Object.fromEntries(
    (agent.value?.inboxes || []).map(inbox => [inbox.inbox_id, inbox.mode])
  )
);
const errors = ref({});
const saving = ref({});

const modeOf = inboxId => modes.value[inboxId] || 'off';
const liveCount = computed(
  () => inboxes.value.filter(inbox => modeOf(inbox.id) !== 'off').length
);

const change = async (inbox, mode) => {
  saving.value = { ...saving.value, [inbox.id]: true };
  errors.value = { ...errors.value, [inbox.id]: '' };
  const wasConnected = agent.value?.connected;
  try {
    const { data } = await aiAgentAPI.updateInboxMode(inbox.id, mode);
    modes.value = { ...modes.value, [inbox.id]: data.mode };
    reload();
  } catch (error) {
    errors.value = {
      ...errors.value,
      [inbox.id]: error?.response?.data?.error || t('AI_AGENT.CHANNELS.ERROR'),
    };
    if (!wasConnected) reload();
  } finally {
    saving.value = { ...saving.value, [inbox.id]: false };
  }
};
</script>

<template>
  <div class="flex flex-col gap-6 max-w-3xl">
    <header class="flex flex-col gap-1">
      <h1 class="text-heading-1 text-n-slate-12">
        {{ t('AI_AGENT.CHANNELS.TITLE') }}
      </h1>
      <p class="text-body-para text-n-slate-11">
        {{ t('AI_AGENT.CHANNELS.DESCRIPTION') }}
      </p>
    </header>
    <p v-if="!inboxes.length" class="text-body-main text-n-slate-11">
      {{ t('AI_AGENT.CHANNELS.EMPTY') }}
    </p>
    <template v-else>
      <p class="text-body-main text-n-slate-11">
        {{
          t('AI_AGENT.CHANNELS.LIVE', {
            live: liveCount,
            total: inboxes.length,
          })
        }}
      </p>
      <ul
        class="reset-base list-none flex flex-col rounded-md outline outline-1 outline-n-weak divide-y divide-n-weak"
      >
        <ChannelModeRow
          v-for="inbox in inboxes"
          :key="inbox.id"
          :inbox="inbox"
          :mode="modeOf(inbox.id)"
          :error="errors[inbox.id]"
          :is-saving="saving[inbox.id]"
          @change="mode => change(inbox, mode)"
        />
      </ul>
    </template>
  </div>
</template>
