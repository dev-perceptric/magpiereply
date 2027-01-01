<script setup>
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { useBranding } from 'shared/composables/useBranding';
import oauthAPI from 'dashboard/api/oauth';
import Button from 'dashboard/components-next/button/Button.vue';
import Spinner from 'dashboard/components-next/spinner/Spinner.vue';

const route = useRoute();
const { t } = useI18n();
const { replaceInstallationName } = useBranding();

const details = ref(null);
const isLoading = ref(true);
const isAnswering = ref(false);
const hasError = ref(false);
const errorDetail = ref('');

// The app's name goes in last, so the installation name never changes it.
const APP_PLACEHOLDER = '{app}';
const title = computed(() =>
  replaceInstallationName(
    t('OAUTH_CONSENT.TITLE', { app: APP_PLACEHOLDER })
  ).replace(APP_PLACEHOLDER, () => details.value.client.name)
);
const abilities = computed(() =>
  [
    { scope: 'magpie:read', label: t('OAUTH_CONSENT.CAN.READ') },
    { scope: 'magpie:suggest', label: t('OAUTH_CONSENT.CAN.SUGGEST') },
    { scope: 'magpie:manage', label: t('OAUTH_CONSENT.CAN.MANAGE') },
  ].filter(({ scope }) => details.value.scopes.includes(scope))
);
const accountNames = computed(() =>
  details.value.accounts.map(({ name }) => name).join(', ')
);

const showError = error => {
  hasError.value = true;
  errorDetail.value = error.response?.data?.error_description || '';
};

const answer = async sendAnswer => {
  isAnswering.value = true;
  hasError.value = false;
  try {
    const { data } = await sendAnswer(route.query);
    window.location.assign(data.redirect_uri);
  } catch (error) {
    // A no comes back with status 400 and the address to tell the app.
    const redirectUri = error.response?.data?.redirect_uri;
    if (redirectUri) {
      window.location.assign(redirectUri);
      return;
    }
    showError(error);
    isAnswering.value = false;
  }
};

onMounted(async () => {
  try {
    const { data } = await oauthAPI.getDetails(route.query);
    details.value = data;
  } catch (error) {
    showError(error);
  } finally {
    isLoading.value = false;
  }
});
</script>

<template>
  <main
    class="flex min-h-screen items-center justify-center bg-n-background p-6"
  >
    <div
      class="flex w-full max-w-lg flex-col gap-4 rounded-xl bg-n-solid-1 p-6 shadow"
    >
      <Spinner v-if="isLoading" class="self-center" />
      <template v-if="details">
        <div>
          <h1 class="break-words text-xl font-semibold text-n-slate-12">
            {{ title }}
          </h1>
          <p class="mb-0 break-words text-sm text-n-slate-11">
            {{ details.client.host }}
          </p>
        </div>
        <p class="mb-0 break-words text-n-slate-11">
          {{ t('OAUTH_CONSENT.INTRO', { app: details.client.name }) }}
        </p>
        <p
          v-if="accountNames"
          class="mb-0 max-h-24 overflow-y-auto break-words text-sm text-n-slate-12"
        >
          {{ accountNames }}
        </p>
        <ul class="list-disc ps-5 text-n-slate-12">
          <li v-for="{ scope, label } in abilities" :key="scope">
            {{ label }}
          </li>
        </ul>
        <p class="mb-0 text-n-slate-11">{{ t('OAUTH_CONSENT.CANNOT') }}</p>
        <p class="mb-0 break-words text-n-slate-11">
          {{ t('OAUTH_CONSENT.RETURN', { host: details.redirect_host }) }}
        </p>
      </template>
      <div v-if="hasError" role="alert" class="text-n-ruby-11">
        <p class="mb-0">{{ t('OAUTH_CONSENT.ERROR') }}</p>
        <p v-if="errorDetail" class="mb-0 text-sm">{{ errorDetail }}</p>
      </div>
      <div v-if="details" class="flex justify-end gap-2">
        <Button
          faded
          slate
          :label="t('OAUTH_CONSENT.CANCEL')"
          :disabled="isAnswering"
          @click="answer(oauthAPI.deny)"
        />
        <Button
          :label="t('OAUTH_CONSENT.ALLOW')"
          :disabled="isAnswering"
          @click="answer(oauthAPI.allow)"
        />
      </div>
    </div>
  </main>
</template>
