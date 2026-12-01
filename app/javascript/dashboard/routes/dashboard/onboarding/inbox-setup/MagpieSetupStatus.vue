<script setup>
import { computed, ref } from 'vue';
import { useTimeoutPoll } from '@vueuse/core';
import { useI18n } from 'vue-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import CreationStatusRow from './CreationStatusRow.vue';

// Sign-up turns Magpie AI on for the new chat widget and hands it the team's
// website (Magpie::OnboardingSetupJob). This row follows that job: Magpie on,
// then the website read. It hides itself on installs without the Magpie agent.
const POLL_INTERVAL = 4000;
// Reading a large site can take a few minutes; stop asking after about three.
const MAX_POLLS = 45;

const { t } = useI18n();

const available = ref(true);
const enabled = ref(false);
const website = ref(null);
const polls = ref(0);

const isDone = computed(
  () =>
    enabled.value &&
    (!website.value || ['ready', 'failed'].includes(website.value.status))
);

const status = computed(() => {
  if (!enabled.value) {
    return t('ONBOARDING_INBOX_SETUP.CREATED_FOR_YOU.MAGPIE_TURNING_ON');
  }
  if (website.value?.status === 'reading') {
    return t('ONBOARDING_INBOX_SETUP.CREATED_FOR_YOU.MAGPIE_READING');
  }
  if (website.value?.status === 'failed') {
    return t('ONBOARDING_INBOX_SETUP.CREATED_FOR_YOU.MAGPIE_WEBSITE_FAILED');
  }
  if (website.value?.status === 'ready') {
    return t(
      'ONBOARDING_INBOX_SETUP.CREATED_FOR_YOU.MAGPIE_READY_PAGES',
      { count: website.value.pages },
      website.value.pages
    );
  }
  return t('ONBOARDING_INBOX_SETUP.CREATED_FOR_YOU.MAGPIE_READY');
});

const check = async () => {
  const { data } = await aiAgentAPI.show();
  available.value = data.available !== false;
  enabled.value = Boolean(data.enabled);
  if (!available.value || !enabled.value) return;
  const { data: sources } = await aiAgentAPI.sources();
  website.value =
    (sources.sources || []).find(source => source.kind === 'website') || null;
};

const { pause } = useTimeoutPoll(
  async () => {
    polls.value += 1;
    try {
      await check();
    } catch {
      // The agent may still be starting up for this team; try again next round.
    }
    if (!available.value || isDone.value || polls.value >= MAX_POLLS) pause();
  },
  POLL_INTERVAL,
  { immediate: true }
);
</script>

<!-- eslint-disable-next-line vue/no-root-v-if -->
<template>
  <CreationStatusRow
    v-if="available"
    :ready="isDone"
    :title="t('ONBOARDING_INBOX_SETUP.CREATED_FOR_YOU.MAGPIE')"
    :description="
      t('ONBOARDING_INBOX_SETUP.CREATED_FOR_YOU.MAGPIE_DESCRIPTION')
    "
    :status="status"
  />
</template>
