<script setup>
import { onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useAlert } from 'dashboard/composables';
import mcpConnectionsAPI from 'dashboard/api/mcpConnections';
import Button from 'dashboard/components-next/button/Button.vue';
import Dialog from 'dashboard/components-next/dialog/Dialog.vue';
import EmptyStateLayout from 'dashboard/components-next/EmptyStateLayout.vue';
import Icon from 'dashboard/components-next/icon/Icon.vue';
import SectionLayout from '../account/components/SectionLayout.vue';

// The AI apps the person signed in from. The whole section stays hidden until the server says that's possible.
const { t, locale } = useI18n();

const isEnabled = ref(false);
const connections = ref([]);
const disconnecting = ref(null);
const isDisconnecting = ref(false);
const disconnectDialog = ref(null);

const day = date =>
  new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium' }).format(
    new Date(date)
  );

const askToDisconnect = connection => {
  disconnecting.value = connection;
  disconnectDialog.value.open();
};

// A 404 means the app was already disconnected, perhaps in another tab, so there's nothing left to end.
const endConnection = async id => {
  try {
    await mcpConnectionsAPI.delete(id);
  } catch (error) {
    if (error.response?.status !== 404) throw error;
  }
};

const disconnect = async () => {
  const { id, name } = disconnecting.value;
  isDisconnecting.value = true;
  try {
    await endConnection(id);
    connections.value = connections.value.filter(
      connection => connection.id !== id
    );
    useAlert(t('PROFILE_SETTINGS.FORM.AI_APPS_SECTION.DISCONNECTED', { name }));
  } catch {
    useAlert(t('PROFILE_SETTINGS.FORM.AI_APPS_SECTION.DISCONNECT_ERROR'));
  } finally {
    isDisconnecting.value = false;
    disconnectDialog.value?.close();
  }
};

onMounted(async () => {
  try {
    const { data } = await mcpConnectionsAPI.get();
    isEnabled.value = data.enabled;
    connections.value = data.connections;
  } catch {
    // Signing in may be off, so the section stays hidden and nobody gets an error about it.
    isEnabled.value = false;
  }
});
</script>

<template>
  <SectionLayout
    v-if="isEnabled"
    with-border
    :title="t('PROFILE_SETTINGS.FORM.AI_APPS_SECTION.TITLE')"
    :description="t('PROFILE_SETTINGS.FORM.AI_APPS_SECTION.NOTE')"
  >
    <ul v-if="connections.length" class="m-0 flex list-none flex-col gap-3 p-0">
      <li
        v-for="connection in connections"
        :key="connection.id"
        class="flex items-center justify-between gap-4 rounded-xl border border-n-slate-4 bg-n-background p-4"
      >
        <div class="flex min-w-0 items-start gap-3">
          <Icon
            icon="i-lucide-plug-zap"
            class="mt-0.5 size-5 flex-shrink-0 text-n-slate-10"
            aria-hidden="true"
          />
          <div class="flex min-w-0 flex-col gap-1">
            <span class="break-words text-heading-3 text-n-slate-12">
              {{ connection.name }}
            </span>
            <span class="break-words text-body-main text-n-slate-11">
              {{ connection.host }}
            </span>
            <span class="text-body-main text-n-slate-11">
              {{
                t('PROFILE_SETTINGS.FORM.AI_APPS_SECTION.CONNECTED', {
                  date: day(connection.connected_at),
                })
              }}
            </span>
          </div>
        </div>
        <Button
          type="button"
          faded
          xs
          color="ruby"
          class="flex-shrink-0"
          :label="t('PROFILE_SETTINGS.FORM.AI_APPS_SECTION.DISCONNECT')"
          :aria-label="
            t('PROFILE_SETTINGS.FORM.AI_APPS_SECTION.DISCONNECT_LABEL', {
              name: connection.name,
            })
          "
          @click="askToDisconnect(connection)"
        />
      </li>
    </ul>
    <EmptyStateLayout
      v-else
      figure="loupe"
      :title="t('PROFILE_SETTINGS.FORM.AI_APPS_SECTION.EMPTY_TITLE')"
      :subtitle="t('PROFILE_SETTINGS.FORM.AI_APPS_SECTION.EMPTY_NOTE')"
    />
    <Dialog
      ref="disconnectDialog"
      type="alert"
      :title="
        t('PROFILE_SETTINGS.FORM.AI_APPS_SECTION.DISCONNECT_TITLE', {
          name: disconnecting?.name,
        })
      "
      :description="t('PROFILE_SETTINGS.FORM.AI_APPS_SECTION.DISCONNECT_BODY')"
      :confirm-button-label="
        t('PROFILE_SETTINGS.FORM.AI_APPS_SECTION.DISCONNECT')
      "
      :is-loading="isDisconnecting"
      @confirm="disconnect"
    />
  </SectionLayout>
</template>
