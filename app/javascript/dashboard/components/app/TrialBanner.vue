<script setup>
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { useAccount } from 'dashboard/composables/useAccount';
import { useAdmin } from 'dashboard/composables/useAdmin';
import Banner from 'dashboard/components-next/banner/Banner.vue';

// MagpieReply Cloud: tells administrators how long their trial has left. Hidden on the Billing page itself.
const DAY_IN_MS = 24 * 60 * 60 * 1000;

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const { accountId, currentAccount } = useAccount();
const { isAdmin } = useAdmin();

const trialEndsAt = computed(() => {
  const billing = currentAccount.value?.billing;
  return billing?.state === 'trialing' ? billing.trial_ends_at : null;
});

const daysLeft = computed(() =>
  Math.max(0, Math.ceil((trialEndsAt.value * 1000 - Date.now()) / DAY_IN_MS))
);

const isVisible = computed(
  () =>
    isAdmin.value &&
    Boolean(trialEndsAt.value) &&
    route.name !== 'billing_settings_index'
);

const openBilling = () => {
  router.push({
    name: 'billing_settings_index',
    params: { accountId: accountId.value },
  });
};
</script>

<!-- eslint-disable-next-line vue/no-root-v-if -->
<template>
  <Banner
    v-if="isVisible"
    color="blue"
    class="!rounded-none !justify-center flex-wrap shrink-0"
    :action-label="t('BILLING_SETTINGS.TRIAL_BANNER.ACTION')"
    @action="openBilling"
  >
    {{
      t('BILLING_SETTINGS.TRIAL_BANNER.MESSAGE', { count: daysLeft }, daysLeft)
    }}
  </Banner>
</template>
