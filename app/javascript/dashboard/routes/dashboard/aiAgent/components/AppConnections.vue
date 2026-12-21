<script setup>
import { ref, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { useAlert } from 'dashboard/composables';
import aiAgentAPI from 'dashboard/api/aiAgent';
import {
  forgetImportSignIn,
  isImportSignIn,
  kindForProvider,
} from '../constants/imports';

import Button from 'dashboard/components-next/button/Button.vue';
import Label from 'dashboard/components-next/label/Label.vue';
import Input from 'dashboard/components-next/input/Input.vue';
import AppLogo from './AppLogo.vue';

const STATUS = {
  connected: { key: 'CONNECTED', color: 'teal' },
  not_connected: { key: 'NOT_CONNECTED', color: 'slate' },
  pending: { key: 'PENDING', color: 'teal' },
  failed: { key: 'FAILED', color: 'ruby' },
};

const { t } = useI18n();
const route = useRoute();
const router = useRouter();

const apps = ref([]);
const busy = ref(null);
// Shopify signs in per store, so its Connect first asks for the store's address.
const askingForStore = ref(false);
const shop = ref('');

const errorMessage = error =>
  error?.response?.data?.error || t('AI_AGENT_SETTINGS.APPS.ERROR');

const statusOf = app => {
  if (!app.available) return { key: 'NEEDS_SETUP', color: 'amber' };
  return STATUS[app.status] || STATUS.not_connected;
};

const load = async () => {
  try {
    const { data } = await aiAgentAPI.apps();
    apps.value = data.apps;
  } catch (error) {
    useAlert(errorMessage(error));
  }
};

// The app's own sign-in page sends the admin back here with how it went. A Shopify sign-in started from
// Content's Import dialog goes on to Content, which finishes the import.
const showReturn = () => {
  const { app, result, message, ...rest } = route.query;
  if (!app || !message) return;
  if (isImportSignIn(kindForProvider(app))) {
    const { tab, ...others } = rest;
    router.replace({
      name: 'ai_agent_content',
      params: route.params,
      query: { ...others, app, result, message },
    });
    return;
  }
  useAlert(message);
  router.replace({ query: rest });
};

const connect = async app => {
  if (app.provider === 'shopify' && !askingForStore.value) {
    askingForStore.value = true;
    return;
  }
  busy.value = app.provider;
  try {
    const { data } =
      app.provider === 'shopify'
        ? await aiAgentAPI.connectApp(app.provider, shop.value.trim())
        : await aiAgentAPI.connectApp(app.provider);
    forgetImportSignIn();
    window.location.assign(data.authorize_url);
  } catch (error) {
    useAlert(errorMessage(error));
    busy.value = null;
  }
};

const disconnect = async app => {
  busy.value = app.provider;
  try {
    await aiAgentAPI.disconnectApp(app.provider);
    await load();
  } catch (error) {
    useAlert(errorMessage(error));
  } finally {
    busy.value = null;
  }
};

onMounted(() => {
  showReturn();
  load();
});
</script>

<template>
  <div
    class="flex flex-col gap-3 p-4 outline outline-1 -outline-offset-1 outline-n-weak rounded-xl"
  >
    <div class="flex flex-col gap-1">
      <span class="text-heading-3 text-n-slate-12">
        {{ t('AI_AGENT_SETTINGS.APPS.HEADER') }}
      </span>
    </div>
    <div
      v-for="app in apps"
      :key="app.provider"
      class="flex items-center gap-3 py-3 border-t border-n-weak"
    >
      <AppLogo :app="app.provider" size="lg" />
      <div class="flex flex-col flex-1 min-w-0 gap-0.5">
        <div class="flex items-center gap-2">
          <span class="text-body-main font-medium text-n-slate-12 text-pretty">
            {{ app.name }}
          </span>
          <Label
            :label="t(`AI_AGENT_SETTINGS.APPS.${statusOf(app).key}`)"
            :color="statusOf(app).color"
            compact
          />
        </div>
        <span class="text-body-main text-n-slate-11 text-pretty">
          {{ t(`AI_AGENT_SETTINGS.APPS.DETAILS.${app.provider}`) }}
        </span>
        <span
          v-if="app.status === 'failed' && app.error"
          class="text-body-main text-n-ruby-11 text-pretty"
        >
          {{ app.error }}
        </span>
        <form
          v-if="app.provider === 'shopify' && askingForStore"
          class="flex items-end gap-2 mt-1"
          @submit.prevent="connect(app)"
        >
          <Input
            v-model="shop"
            class="flex-1"
            :label="t('AI_AGENT_SETTINGS.APPS.SHOPIFY_STORE')"
            :placeholder="t('AI_AGENT_SETTINGS.APPS.SHOPIFY_STORE_PLACEHOLDER')"
            autofocus
          />
          <Button
            color="teal"
            type="submit"
            :label="t('AI_AGENT_SETTINGS.APPS.CONTINUE')"
            :is-loading="busy === app.provider"
            :disabled="!shop.trim()"
            sm
          />
        </form>
      </div>
      <Button
        v-if="app.status === 'connected'"
        color="teal"
        :label="t('AI_AGENT_SETTINGS.APPS.DISCONNECT')"
        :is-loading="busy === app.provider"
        slate
        sm
        @click="disconnect(app)"
      />
      <Button
        v-else-if="!(app.provider === 'shopify' && askingForStore)"
        color="teal"
        :label="t('AI_AGENT_SETTINGS.APPS.CONNECT')"
        :is-loading="busy === app.provider"
        :disabled="!app.available"
        sm
        @click="connect(app)"
      />
    </div>
  </div>
</template>
