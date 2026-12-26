<script setup>
import { computed, inject, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { useAlert } from 'dashboard/composables';
import { useMapGetter } from 'dashboard/composables/store';
import aiAgentAPI from 'dashboard/api/aiAgent';
import voiceAgentsAPI from 'dashboard/api/voiceAgents';
import Button from 'dashboard/components-next/button/Button.vue';
import Label from 'dashboard/components-next/label/Label.vue';
import { useVoiceAgents } from '../composables/useVoiceAgents';
import { groupsFor } from '../constants/channelGroups';
import { PAGE_ICONS } from '../constants/pageIcons';
import { VOICE_JOBS } from '../constants/voice';

// The agent at a glance, each line a way into its page, then the one button that puts it to work.
const props = defineProps({
  profile: { type: Object, required: true },
  answered: { type: Number, default: 0 },
  total: { type: Number, default: 0 },
});
const { t } = useI18n();
const router = useRouter();
const { agent, reload, unpublished, publish, openPreview } = inject('aiAgent');
const storeInboxes = useMapGetter('inboxes/getInboxes');

// The channel that's already on, or the one Go live turns on: the website chat before anything else.
const modeOf = inbox =>
  agent.value.inboxes?.find(({ inbox_id: id }) => id === inbox.id)?.mode ??
  'off';
const channel = computed(
  () =>
    storeInboxes.value.find(inbox => modeOf(inbox) !== 'off') ??
    storeInboxes.value.find(
      ({ channel_type: type }) => type === 'Channel::WebWidget'
    ) ??
    groupsFor(storeInboxes.value)[0]?.inboxes[0] ??
    null
);
const isOn = computed(
  () => Boolean(channel.value) && modeOf(channel.value) !== 'off'
);
const isLive = computed(() => isOn.value && !unpublished.value.length);
const channelRoute = computed(() => {
  const group = groupsFor(storeInboxes.value).find(({ inboxes }) =>
    inboxes.some(({ id }) => id === channel.value?.id)
  );
  return group
    ? { name: 'ai_agent_deploy', params: { channel: group.key } }
    : { name: 'channels_add', params: { kind: 'website' } };
});
const channelText = computed(() => {
  if (!channel.value) return t('AI_AGENT.SET_UP.NO_CHANNEL');
  const mode = isOn.value ? modeOf(channel.value) : 'draft';
  return t('AI_AGENT.SET_UP.CHANNEL_VALUE', {
    inbox: channel.value.name,
    mode: t(`AI_AGENT.CHANNELS.MODES.${mode.toUpperCase()}`),
  });
});

const listed = titles => titles.join(', ');
const rows = computed(() => {
  const { profile } = props;
  const row = (key, icon, label, value, count) => ({
    key,
    icon,
    label,
    value,
    count,
    to: { name: `ai_agent_${key}` },
  });
  const counted = key =>
    row(
      key,
      PAGE_ICONS[`ai_agent_${key}`],
      t(`AI_AGENT.NAV.${key.toUpperCase()}`),
      '',
      profile[key]
    );
  return [
    profile.company &&
      row(
        'agent',
        'i-lucide-building-2',
        t('AI_AGENT.SET_UP.BUSINESS'),
        profile.company
      ),
    {
      ...row(
        'agent',
        'i-lucide-palette',
        t('AI_AGENT.SET_UP.STYLE'),
        t('AI_AGENT.SET_UP.STYLE_VALUE', {
          name: profile.name,
          tone: t(
            `AI_AGENT.GUIDANCE.BASICS.TONES.${profile.tone.toUpperCase()}`
          ),
        })
      ),
      key: 'style',
    },
    props.total && {
      ...row(
        'answers',
        PAGE_ICONS.ai_agent_answers,
        t('AI_AGENT.ANSWERS.SCORE'),
        ''
      ),
      count: t('AI_AGENT.ANSWERS.SCORE_VALUE', {
        answered: props.answered,
        total: props.total,
      }),
    },
    profile.policies.length &&
      row(
        'guidance',
        PAGE_ICONS.ai_agent_guidance,
        t('AI_AGENT.NAV.GUIDANCE'),
        listed(profile.policies),
        profile.policies.length
      ),
    profile.procedures.length &&
      row(
        'procedures',
        PAGE_ICONS.ai_agent_procedures,
        t('AI_AGENT.NAV.PROCEDURES'),
        listed(profile.procedures),
        profile.procedures.length
      ),
    ...['saved_replies', 'glossary', 'escalation', 'tests'].map(
      key => profile[key] && counted(key)
    ),
    {
      ...row(
        'channel',
        'i-lucide-radio-tower',
        t('AI_AGENT.SET_UP.CHANNEL'),
        channelText.value
      ),
      to: channelRoute.value,
    },
  ].filter(Boolean);
});

const isGoingLive = ref(false);
const goLive = async () => {
  if (!channel.value) {
    router.push(channelRoute.value);
    return;
  }
  isGoingLive.value = true;
  try {
    if (unpublished.value.length && !(await publish())) return;
    if (!isOn.value) {
      await aiAgentAPI.updateInbox(channel.value.id, { mode: 'draft' });
    }
    await reload();
  } catch (caught) {
    useAlert(caught?.response?.data?.error || t('AI_AGENT.CHANNELS.ERROR'));
  } finally {
    isGoingLive.value = false;
  }
};

// Voice agents are separate, so this one starts as a copy of what the chat agent knows.
const { status: voiceStatus, agents: voiceAgents, load } = useVoiceAgents();
const hasVoice = computed(() => voiceStatus.value === 'ready');
const isCreating = ref(false);
const createPhone = async () => {
  isCreating.value = true;
  try {
    const { data } = await voiceAgentsAPI.createAgent({
      name: props.profile.name,
      job: VOICE_JOBS[0].key,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      fromChat: true,
    });
    router.push({
      name: 'ai_agent_voice_agent',
      params: { agentId: data.agent.id },
    });
  } catch (caught) {
    useAlert(caught?.response?.data?.error || t('AI_AGENT.TRAIN.ERROR'));
  } finally {
    isCreating.value = false;
  }
};
onMounted(load);
</script>

<template>
  <div class="flex flex-col gap-4">
    <ul
      class="flex flex-col p-0 m-0 list-none divide-y divide-n-weak"
      data-test="summary"
    >
      <li v-for="row in rows" :key="row.key">
        <router-link
          :to="row.to"
          class="flex items-center gap-3 px-2 py-3 -mx-2 rounded-md text-body-main hover:bg-n-alpha-1 transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-n-teal-9"
        >
          <span
            :class="row.icon"
            class="size-4 shrink-0 text-n-teal-10"
            aria-hidden="true"
          />
          <span class="w-32 sm:w-40 shrink-0 font-medium text-n-slate-12">
            {{ row.label }}
          </span>
          <span class="flex-1 min-w-0 truncate text-n-slate-11">
            {{ row.value }}
          </span>
          <span v-if="row.count" class="shrink-0 tabular-nums text-n-slate-12">
            {{ row.count }}
          </span>
          <span
            class="i-lucide-chevron-right size-4 shrink-0 text-n-slate-9 rtl:rotate-180"
            aria-hidden="true"
          />
        </router-link>
      </li>
      <li
        v-if="hasVoice && !voiceAgents.length"
        class="flex items-center gap-3 py-2"
        data-test="phone"
      >
        <span
          class="i-lucide-phone size-4 shrink-0 text-n-teal-10"
          aria-hidden="true"
        />
        <span class="flex-1 text-body-main font-medium text-n-slate-12">
          {{ t('AI_AGENT.SET_UP.PHONE') }}
        </span>
        <Button
          v-tooltip.top="t('AI_AGENT.SET_UP.PHONE_HINT')"
          size="sm"
          variant="faded"
          color="slate"
          icon="i-lucide-plus"
          :label="t('AI_AGENT.SET_UP.CREATE_PHONE')"
          :is-loading="isCreating"
          @click="createPhone"
        />
      </li>
    </ul>
    <div class="flex flex-wrap items-center gap-3">
      <Label
        v-if="isLive"
        :label="t('AI_AGENT.SET_UP.LIVE')"
        color="teal"
        data-test="live"
      >
        <template #icon>
          <span class="i-lucide-circle-check size-3" aria-hidden="true" />
        </template>
      </Label>
      <Button
        v-else
        v-tooltip.top="t('AI_AGENT.SET_UP.GO_LIVE_HINT')"
        color="teal"
        icon="i-lucide-rocket"
        :label="t('AI_AGENT.SET_UP.GO_LIVE')"
        :is-loading="isGoingLive"
        @click="goLive"
      />
      <Button
        variant="faded"
        color="slate"
        icon="i-lucide-message-square-text"
        :label="t('AI_AGENT.SET_UP.PREVIEW')"
        @click="openPreview()"
      />
      <slot name="actions" />
    </div>
  </div>
</template>
