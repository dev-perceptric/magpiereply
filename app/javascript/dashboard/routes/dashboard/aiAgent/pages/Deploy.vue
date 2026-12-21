<script setup>
import { computed, inject, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { useMapGetter, useStore } from 'dashboard/composables/store';
import aiAgentAPI from 'dashboard/api/aiAgent';
import Label from 'dashboard/components-next/label/Label.vue';
import SidePanel from 'dashboard/components-next/side-panel/SidePanel.vue';
import AgentPageHeader from '../components/AgentPageHeader.vue';
import ChannelModeRow from '../components/ChannelModeRow.vue';
import DeployStage from '../components/DeployStage.vue';
import WidgetInstall from '../components/WidgetInstall.vue';
import { channelLogo, groupOf } from '../constants/channelGroups';
import SectionTitle from '../components/SectionTitle.vue';
import SectionBranch from '../components/SectionBranch.vue';

const STATUS_ICONS = {
  live: 'i-lucide-radio',
  draft: 'i-lucide-pencil-line',
  off: 'i-lucide-power-off',
};
const STATUS_COLORS = { live: 'teal', draft: 'amber', off: 'slate' };
const CONTENT_PARTS = [
  ['websites', 'WEBSITES'],
  ['files', 'FILES'],
  ['snippets', 'SNIPPETS'],
  ['imports', 'IMPORTS'],
  ['articles', 'ARTICLES'],
];

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const { agent, reload } = inject('aiAgent');
const store = useStore();
const storeInboxes = useMapGetter('inboxes/getInboxes');
// A refresh or a bookmark opens this page before the inbox list has arrived.
const hasLoadedInboxes = ref(storeInboxes.value.length > 0);

const channel = computed(() => route.params.channel);
const inboxes = computed(() =>
  storeInboxes.value.filter(inbox => groupOf(inbox) === channel.value)
);

// What each inbox is set to now; an inbox Magpie never touched is off.
const modes = ref(
  Object.fromEntries(
    (agent.value?.inboxes || []).map(inbox => [inbox.inbox_id, inbox.mode])
  )
);
const audiences = ref(
  Object.fromEntries(
    (agent.value?.inboxes || []).map(inbox => [inbox.inbox_id, inbox.audience])
  )
);
const errors = ref({});
const saving = ref({});
const summary = ref(null);
const panel = ref(null);

const modeOf = inboxId => modes.value[inboxId] || 'off';
const audienceOf = inboxId => audiences.value[inboxId] || 'everyone';

// Every inbox shares one value, or the page says it depends.
const sharedValue = (readValue, mixed) => {
  const values = new Set(inboxes.value.map(inbox => readValue(inbox.id)));
  return values.size === 1 ? [...values][0] : mixed;
};

const status = computed(() => {
  const inboxModes = inboxes.value.map(inbox => modeOf(inbox.id));
  if (inboxModes.includes('auto')) return 'live';
  return inboxModes.includes('draft') ? 'draft' : 'off';
});

const logos = computed(() => [
  ...new Set(inboxes.value.map(inbox => channelLogo(inbox))),
]);
const websiteInboxes = computed(() =>
  inboxes.value.filter(inbox => inbox.channel_type === 'Channel::WebWidget')
);

const audienceValue = computed(() => {
  const audience = sharedValue(inbox => audienceOf(inbox), null);
  return audience
    ? t(`AI_AGENT.CHANNELS.AUDIENCES.${audience.toUpperCase()}`)
    : t('AI_AGENT.DEPLOY.AUDIENCE_MIXED');
});
const modeValue = computed(() => {
  const mode = sharedValue(inbox => modeOf(inbox), null);
  return mode
    ? t(`AI_AGENT.CHANNELS.MODES.${mode.toUpperCase()}`)
    : t('AI_AGENT.DEPLOY.MODE_MIXED');
});

const contentValue = computed(() =>
  CONTENT_PARTS.filter(([part]) => summary.value?.content[part] > 0)
    .map(([part, key]) =>
      t(`AI_AGENT.DEPLOY.CONTENT_PARTS.${key}`, summary.value.content[part])
    )
    .join(', ')
);
const hasContent = computed(() => !summary.value || contentValue.value !== '');

const writesRows = computed(() => [
  {
    label: t('AI_AGENT.DEPLOY.ROWS.WHO'),
    icon: 'i-lucide-users',
    value: audienceValue.value,
    action: 'panel',
  },
  {
    label: t('AI_AGENT.DEPLOY.ROWS.INBOXES'),
    icon: 'i-lucide-inbox',
    value: inboxes.value.map(inbox => inbox.name).join(', '),
    action: 'panel',
  },
  {
    label: t('AI_AGENT.DEPLOY.ROWS.MODE'),
    icon: 'i-lucide-toggle-right',
    value: modeValue.value,
    action: 'panel',
  },
]);

const answersRows = computed(() => [
  {
    label: t('AI_AGENT.DEPLOY.ROWS.CONTENT'),
    icon: 'i-lucide-book-open',
    value: contentValue.value,
    warning: hasContent.value ? '' : t('AI_AGENT.DEPLOY.NO_CONTENT'),
    to: { name: 'ai_agent_content' },
  },
  {
    label: t('AI_AGENT.DEPLOY.ROWS.GUIDANCE'),
    icon: 'i-lucide-compass',
    value: t('AI_AGENT.DEPLOY.GUIDELINES', summary.value?.guidance ?? 0),
    to: { name: 'ai_agent_guidance' },
  },
  {
    label: t('AI_AGENT.DEPLOY.ROWS.PROCEDURES'),
    icon: 'i-lucide-list-checks',
    value: t('AI_AGENT.DEPLOY.PROCEDURES_ON', {
      count: summary.value?.procedures ?? 0,
    }),
    to: { name: 'ai_agent_procedures' },
  },
]);

const handsOffRows = computed(() => [
  {
    label: t('AI_AGENT.DEPLOY.ROWS.HANDS_OFF'),
    icon: 'i-lucide-arrow-up-right',
    value: t('AI_AGENT.DEPLOY.HANDS_OFF', summary.value?.rules ?? 0),
    to: { name: 'ai_agent_escalation' },
  },
]);

const openPanel = row => {
  if (row.action === 'panel') panel.value.open();
};

// `changes` is { mode } or { audience }; only what changed goes to the server.
const change = async (inbox, changes) => {
  saving.value = { ...saving.value, [inbox.id]: true };
  errors.value = { ...errors.value, [inbox.id]: '' };
  const wasConnected = agent.value?.connected;
  try {
    const { data } = await aiAgentAPI.updateInbox(inbox.id, changes);
    if (data.mode) modes.value = { ...modes.value, [inbox.id]: data.mode };
    if (data.audience) {
      audiences.value = { ...audiences.value, [inbox.id]: data.audience };
    }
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

// An unknown channel, or one the account has no inboxes in, has nothing to deploy.
watch(
  [inboxes, hasLoadedInboxes],
  ([list, hasLoaded]) => {
    if (hasLoaded && !list.length) {
      router.replace({ name: 'ai_agent_get_started' });
    }
  },
  { immediate: true }
);

onMounted(async () => {
  if (!hasLoadedInboxes.value) {
    await store.dispatch('inboxes/get');
    hasLoadedInboxes.value = true;
  }
  try {
    const { data } = await aiAgentAPI.deploySummary();
    summary.value = data;
  } catch {
    // Without the summary the counts read as zero.
    summary.value = null;
  }
});
</script>

<template>
  <div v-if="inboxes.length" class="flex flex-col gap-6 max-w-3xl">
    <AgentPageHeader
      :title="t(`AI_AGENT.NAV.DEPLOY_GROUPS.${channel.toUpperCase()}`)"
    >
      <template #actions>
        <span
          v-for="logo in logos"
          :key="logo"
          class="size-5"
          :class="logo"
          aria-hidden="true"
        />
        <Label
          :label="t(`AI_AGENT.DEPLOY.STATUS.${status.toUpperCase()}`)"
          :color="STATUS_COLORS[status]"
        >
          <template #icon>
            <span
              class="size-3.5"
              :class="STATUS_ICONS[status]"
              aria-hidden="true"
            />
          </template>
        </Label>
      </template>
    </AgentPageHeader>

    <div class="flex flex-col">
      <DeployStage
        icon="i-lucide-hand"
        tone="amber"
        :title="t('AI_AGENT.DEPLOY.STAGES.WRITES')"
        :rows="writesRows"
        @select="openPanel"
      />
      <span class="w-px h-6 bg-n-weak ms-6" aria-hidden="true" />
      <DeployStage
        icon="i-lucide-bot"
        tone="slate"
        :title="t('AI_AGENT.DEPLOY.STAGES.ANSWERS')"
        :rows="answersRows"
      />
      <span class="w-px h-6 bg-n-weak ms-6" aria-hidden="true" />
      <DeployStage
        icon="i-lucide-user"
        tone="teal"
        :title="t('AI_AGENT.DEPLOY.STAGES.HANDS_OFF')"
        :rows="handsOffRows"
      />
    </div>

    <section v-if="websiteInboxes.length" class="flex flex-col gap-3">
      <SectionTitle
        icon="i-lucide-code"
        :title="t('AI_AGENT.DEPLOY.INSTALL_TITLE')"
      />
      <SectionBranch>
        <div
          v-for="inbox in websiteInboxes"
          :key="inbox.id"
          class="flex flex-col gap-2 p-4 rounded-xl outline outline-1 outline-n-weak bg-n-solid-1"
        >
          <span
            class="flex items-center gap-2 text-body-main font-medium text-n-slate-12 text-pretty"
          >
            <span class="i-lucide-message-circle size-4" aria-hidden="true" />
            {{ inbox.name }}
          </span>
          <WidgetInstall :inbox="inbox" />
        </div>
      </SectionBranch>
    </section>

    <SidePanel
      ref="panel"
      :title="t('AI_AGENT.DEPLOY.INBOXES_PANEL')"
      width="2xl"
    >
      <ul
        class="reset-base list-none flex flex-col -mx-6 -my-5 divide-y divide-n-weak"
      >
        <ChannelModeRow
          v-for="inbox in inboxes"
          :key="inbox.id"
          :inbox="inbox"
          :mode="modeOf(inbox.id)"
          :audience="audienceOf(inbox.id)"
          :error="errors[inbox.id]"
          :is-saving="saving[inbox.id]"
          @change="mode => change(inbox, { mode })"
          @change-audience="audience => change(inbox, { audience })"
        />
      </ul>
    </SidePanel>
  </div>
</template>
