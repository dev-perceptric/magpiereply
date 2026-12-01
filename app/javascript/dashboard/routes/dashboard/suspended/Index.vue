<script setup>
import EmptyState from 'dashboard/components/widgets/EmptyState.vue';
import NextButton from 'dashboard/components-next/button/Button.vue';
import { computed, onMounted } from 'vue';
import { useAdmin } from 'dashboard/composables/useAdmin';
import { useMapGetter } from 'dashboard/composables/store';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { getCurrentAccount } from 'dashboard/helper/permissionsHelper';

const { isAdmin } = useAdmin();
const isOnChatwootCloud = useMapGetter('globalConfig/isOnChatwootCloud');
const currentUser = useMapGetter('getCurrentUser');
const route = useRoute();
const { t } = useI18n();

// MagpieReply Cloud: the trial ended without a plan (administrators are sent to Billing instead)
const isBillingLocked = computed(
  () =>
    getCurrentAccount(currentUser.value, Number(route.params.accountId))
      ?.billing_locked === true
);
const title = computed(() =>
  isBillingLocked.value
    ? t('APP_GLOBAL.ACCOUNT_BILLING_LOCKED.TITLE')
    : t('APP_GLOBAL.ACCOUNT_SUSPENDED.TITLE')
);
const message = computed(() =>
  isBillingLocked.value
    ? t('APP_GLOBAL.ACCOUNT_BILLING_LOCKED.MESSAGE')
    : t('APP_GLOBAL.ACCOUNT_SUSPENDED.MESSAGE')
);

const showBillingLink = computed(
  () => isAdmin.value && isOnChatwootCloud.value
);

const toggleSupportWidgetVisibility = () => {
  if (window.$chatwoot) {
    window.$chatwoot.toggleBubbleVisibility('show');
  }
};

const toggleSupportWidget = () => {
  if (window.$chatwoot) {
    window.$chatwoot.toggle();
  }
};

const setupListenerForWidgetEvent = () => {
  window.addEventListener('chatwoot:on-message', () => {
    toggleSupportWidgetVisibility();
  });
};

onMounted(() => {
  toggleSupportWidgetVisibility();
  setupListenerForWidgetEvent();
});
</script>

<template>
  <div class="items-center bg-n-slate-2 flex justify-center h-full w-full">
    <EmptyState class="max-w-lg" :title="title" :message="message">
      <div class="flex flex-col items-center gap-3 mt-4">
        <NextButton
          icon="i-lucide-life-buoy"
          :label="$t('SIDEBAR_ITEMS.CONTACT_SUPPORT')"
          @click="toggleSupportWidget"
        />
        <router-link
          v-if="showBillingLink"
          :to="{ name: 'billing_settings_index' }"
          class="text-sm text-n-slate-11 hover:text-n-slate-12 hover:underline"
        >
          {{ $t('APP_GLOBAL.ACCOUNT_SUSPENDED.MANAGE_BILLING') }}
        </router-link>
      </div>
    </EmptyState>
  </div>
</template>
