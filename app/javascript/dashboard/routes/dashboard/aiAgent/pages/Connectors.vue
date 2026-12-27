<script setup>
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { useAlert } from 'dashboard/composables';
import aiAgentAPI from 'dashboard/api/aiAgent';
import Button from 'dashboard/components-next/button/Button.vue';
import Dialog from 'dashboard/components-next/dialog/Dialog.vue';
import { useAppConnections } from '../composables/useAppConnections';
import { MAX_CONNECTORS } from '../constants/connectors';
import AgentPageHeader from '../components/AgentPageHeader.vue';
import AppKeyDialog from '../components/AppKeyDialog.vue';
import AvailableApps from '../components/AvailableApps.vue';
import ConnectedApps from '../components/ConnectedApps.vue';
import CustomConnectors from '../components/CustomConnectors.vue';
import SectionTitle from '../components/SectionTitle.vue';
import ShopifyStoreDialog from '../components/ShopifyStoreDialog.vue';

const { t } = useI18n();
const router = useRouter();
const { apps, busy, load, showReturn, connect, disconnect } =
  useAppConnections();

const started = computed(() =>
  apps.value.filter(app => app.status !== 'not_connected')
);
const available = computed(() =>
  apps.value.filter(app => app.status === 'not_connected')
);

const storeDialog = ref(null);
const keyDialog = ref(null);
const keyApp = ref(null);
const start = app => {
  if (app.provider === 'shopify') {
    storeDialog.value?.open();
  } else if (app.needs_key) {
    keyApp.value = app;
    keyDialog.value?.open();
  } else {
    connect(app.provider);
  }
};
const connectWithKey = async key => {
  const isConnected = await connect(keyApp.value.provider, { api_key: key });
  if (isConnected) keyDialog.value?.close();
};

// Disconnecting stops answers that use the app right away, so it asks first.
const disconnectDialog = ref(null);
const leaving = ref(null);
const askDisconnect = app => {
  leaving.value = app;
  disconnectDialog.value?.open();
};
const confirmDisconnect = async () => {
  await disconnect(leaving.value.provider);
  disconnectDialog.value?.close();
};

const connectors = ref([]);
const saving = ref(null);
const errorMessage = error =>
  error?.response?.data?.error || t('AI_AGENT_SETTINGS.APPS.ERROR');
const loadConnectors = async () => {
  try {
    const { data } = await aiAgentAPI.connectors();
    connectors.value = data.connectors;
  } catch (error) {
    useAlert(errorMessage(error));
  }
};
const toggle = async (connector, enabled) => {
  saving.value = connector.id;
  try {
    await aiAgentAPI.setConnectorEnabled(connector.id, enabled);
    // Which connectors sound alike depends on the ones that are on.
    await loadConnectors();
  } catch (error) {
    useAlert(errorMessage(error));
  } finally {
    saving.value = null;
  }
};

onMounted(() => {
  showReturn();
  load();
  loadConnectors();
});
</script>

<template>
  <div class="flex flex-col gap-8 max-w-3xl">
    <AgentPageHeader :title="t('AI_AGENT.CONNECTORS.TITLE')">
      <template #actions>
        <Button
          :label="t('AI_AGENT.CONNECTORS.NEW')"
          icon="i-lucide-plus"
          color="teal"
          size="sm"
          :disabled="connectors.length >= MAX_CONNECTORS"
          @click="router.push({ name: 'ai_agent_connector_new' })"
        />
      </template>
    </AgentPageHeader>

    <section v-if="started.length" class="flex flex-col gap-3">
      <SectionTitle
        icon="i-lucide-plug-zap"
        :title="t('AI_AGENT.CONNECTORS.CONNECTED')"
      />
      <ConnectedApps
        :apps="started"
        :busy="busy"
        @connect="start"
        @disconnect="askDisconnect"
      />
    </section>

    <section v-if="connectors.length" class="flex flex-col gap-3">
      <SectionTitle
        icon="i-lucide-code"
        :title="t('AI_AGENT.CONNECTORS.CUSTOM')"
      />
      <CustomConnectors
        :connectors="connectors"
        :saving="saving"
        @toggle="toggle"
      />
    </section>

    <section v-if="available.length" class="flex flex-col gap-3">
      <SectionTitle
        icon="i-lucide-layout-grid"
        :title="t('AI_AGENT.CONNECTORS.APPS')"
      />
      <AvailableApps :apps="available" :busy="busy" @connect="start" />
    </section>

    <ShopifyStoreDialog
      ref="storeDialog"
      :is-loading="busy === 'shopify'"
      @confirm="connect('shopify', { shop: $event })"
    />
    <AppKeyDialog
      ref="keyDialog"
      :app="keyApp"
      :is-loading="Boolean(keyApp) && busy === keyApp.provider"
      @confirm="connectWithKey"
    />
    <Dialog
      ref="disconnectDialog"
      type="alert"
      :title="t('AI_AGENT.CONNECTORS.DISCONNECT', { name: leaving?.name })"
      :description="t('AI_AGENT.CONNECTORS.DISCONNECT_BODY')"
      :confirm-button-label="t('AI_AGENT_SETTINGS.APPS.DISCONNECT')"
      :is-loading="Boolean(leaving) && busy === leaving.provider"
      @confirm="confirmDisconnect"
    />
  </div>
</template>
