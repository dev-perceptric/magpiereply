<script setup>
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import aiAgentAPI from 'dashboard/api/aiAgent';
import HairlineFigure from 'dashboard/components-next/hairline/HairlineFigure.vue';
import Spinner from 'dashboard/components-next/spinner/Spinner.vue';
import { useMapGetter, useStore } from 'dashboard/composables/store';
import { useAccount } from 'dashboard/composables/useAccount';
import { isChannelAvailable } from 'dashboard/helper/channelAvailability';
import ChannelRow from '../components/ChannelRow.vue';
import { CHANNEL_KINDS } from '../constants/channelKinds';
import { channelStatus } from '../helpers/channelStatus';

// Every place customers can write to, and the way to add another.
const { t, locale } = useI18n();
const router = useRouter();
const store = useStore();
const { currentAccount } = useAccount();
const inboxes = useMapGetter('inboxes/getInboxes');

const isLoading = ref(!inboxes.value.length);
const hasAgent = ref(false);
const modes = ref({});
const seenInboxIds = ref(null);
const saving = ref({});
const errors = ref({});

const features = computed(() => currentAccount.value?.features ?? {});
const kinds = computed(() =>
  CHANNEL_KINDS.map(kind => ({
    ...kind,
    name: t(`CHANNELS_PAGE.KINDS.${kind.key.toUpperCase()}.NAME`),
    help: t(`CHANNELS_PAGE.KINDS.${kind.key.toUpperCase()}.HELP`),
    isAvailable: isChannelAvailable(kind.key, features.value),
  }))
);
const available = computed(() => kinds.value.filter(kind => kind.isAvailable));
const missing = computed(() => {
  // Without the account's features, everything would look missing.
  if (!available.value.length) return '';
  const names = kinds.value
    .filter(kind => !kind.isAvailable)
    .map(kind => kind.name);
  return new Intl.ListFormat(locale.value.replace('_', '-')).format(names);
});

const add = kind =>
  router.push(
    kind.isGuided
      ? { name: 'channels_add', params: { kind: kind.key } }
      : {
          name: 'settings_inboxes_page_channel',
          params: { sub_page: kind.key },
        }
  );

const modeOf = inbox =>
  hasAgent.value ? (modes.value[inbox.id] ?? 'off') : '';
const changeMode = async (inbox, mode) => {
  saving.value = { ...saving.value, [inbox.id]: true };
  errors.value = { ...errors.value, [inbox.id]: '' };
  try {
    await aiAgentAPI.updateInbox(inbox.id, { mode });
    modes.value = { ...modes.value, [inbox.id]: mode };
  } catch (error) {
    errors.value = {
      ...errors.value,
      [inbox.id]: error?.response?.data?.error || t('CHANNELS_PAGE.MODE_ERROR'),
    };
  } finally {
    saving.value = { ...saving.value, [inbox.id]: false };
  }
};

const loadAgent = async () => {
  const [agent, setup] = await Promise.allSettled([
    aiAgentAPI.show(),
    aiAgentAPI.setup(),
  ]);
  if (agent.status === 'fulfilled') {
    const { data } = agent.value;
    hasAgent.value = data.available !== false;
    modes.value = Object.fromEntries(
      (data.inboxes ?? []).map(item => [item.inbox_id, item.mode])
    );
  }
  if (setup.status === 'fulfilled') {
    seenInboxIds.value = setup.value.data.widget_seen ?? null;
  }
};

onMounted(async () => {
  await Promise.all([store.dispatch('inboxes/get'), loadAgent()]);
  isLoading.value = false;
});
</script>

<template>
  <div class="flex-1 w-full h-full min-w-0 overflow-y-auto bg-n-surface-1">
    <div class="flex flex-col w-full max-w-4xl gap-10 px-6 py-8 mx-auto">
      <header class="flex flex-col gap-2">
        <h1 class="m-0 text-heading-1 text-n-slate-12">
          {{ t('CHANNELS_PAGE.TITLE') }}
        </h1>
        <p class="max-w-2xl m-0 text-base text-n-slate-11 text-pretty">
          {{ t('CHANNELS_PAGE.HELP') }}
        </p>
      </header>
      <div v-if="isLoading" class="flex justify-center py-12">
        <Spinner />
      </div>
      <template v-else>
        <section
          v-if="inboxes.length"
          aria-labelledby="connected-channels"
          class="flex flex-col gap-3"
        >
          <h2
            id="connected-channels"
            class="m-0 text-heading-2 text-n-slate-12"
          >
            {{ t('CHANNELS_PAGE.CONNECTED') }}
          </h2>
          <ul
            class="p-0 m-0 list-none divide-y reset-base rounded-xl outline outline-1 outline-n-weak divide-n-weak bg-n-solid-1"
          >
            <ChannelRow
              v-for="inbox in inboxes"
              :key="inbox.id"
              :inbox="inbox"
              :status="channelStatus(inbox, seenInboxIds)"
              :mode="modeOf(inbox)"
              :is-saving="saving[inbox.id]"
              :error="errors[inbox.id]"
              @change-mode="mode => changeMode(inbox, mode)"
            />
          </ul>
        </section>
        <section
          v-else
          class="grid items-center overflow-hidden rounded-xl bg-n-teal-2 sm:grid-cols-2"
        >
          <div class="flex flex-col gap-3 p-6 sm:p-8 sm:pe-0">
            <h2
              class="m-0 text-2xl font-semibold leading-tight tracking-tight text-n-slate-12 text-balance"
            >
              {{ t('CHANNELS_PAGE.EMPTY.TITLE') }}
            </h2>
            <p class="m-0 text-base text-n-slate-11 text-pretty">
              {{ t('CHANNELS_PAGE.EMPTY.HELP') }}
            </p>
          </div>
          <HairlineFigure
            tone="teal"
            name="tray"
            class="mx-auto max-sm:max-w-64"
          />
        </section>
        <section
          v-if="available.length"
          aria-labelledby="add-channel"
          class="flex flex-col gap-3"
        >
          <h2 id="add-channel" class="m-0 text-heading-2 text-n-slate-12">
            {{ t('CHANNELS_PAGE.ADD') }}
          </h2>
          <div class="grid gap-3 sm:grid-cols-2">
            <button
              v-for="kind in available"
              :key="kind.key"
              type="button"
              class="flex items-center gap-3.5 px-4 py-3.5 text-start rounded-xl outline outline-1 outline-n-weak bg-n-solid-1 transition-colors duration-150 hover:outline-n-teal-9 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-n-teal-9"
              @click="add(kind)"
            >
              <span class="flex flex-col flex-1 min-w-0 order-2">
                <span class="text-base font-medium text-n-slate-12">
                  {{ kind.name }}
                </span>
                <span class="text-body-main text-n-slate-11 text-pretty">
                  {{ kind.help }}
                </span>
              </span>
              <span
                class="order-1 grid rounded-lg place-content-center size-10 shrink-0 bg-n-alpha-2 text-n-slate-11"
              >
                <span :class="kind.icon" class="size-5" aria-hidden="true" />
              </span>
              <span
                class="order-3 i-lucide-chevron-right size-4 shrink-0 text-n-slate-10 rtl:rotate-180"
                aria-hidden="true"
              />
            </button>
          </div>
          <p v-if="missing" class="m-0 text-body-main text-n-slate-11">
            {{ t('CHANNELS_PAGE.NOT_AVAILABLE', { names: missing }) }}
          </p>
        </section>
      </template>
    </div>
  </div>
</template>
