<script setup>
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { useAlert } from 'dashboard/composables';
import { useStore } from 'dashboard/composables/store';
import billingAPI from 'dashboard/api/billing';
import { formatCurrencyAmount } from 'dashboard/constants/billing';

import SettingsLayout from '../SettingsLayout.vue';
import BaseSettingsHeader from '../components/BaseSettingsHeader.vue';
import BillingCard from './components/BillingCard.vue';
import BillingMeter from './components/BillingMeter.vue';
import PlanCard from './components/PlanCard.vue';
import Banner from 'dashboard/components-next/banner/Banner.vue';
import Button from 'dashboard/components-next/button/Button.vue';
import Dialog from 'dashboard/components-next/dialog/Dialog.vue';

// After Checkout, Stripe's webhook can land a few seconds after the person comes back.
const CHECKOUT_POLL_ATTEMPTS = 10;
const CREDITS_POLL_ATTEMPTS = 3;
const CHECKOUT_POLL_INTERVAL_MS = 2000;
const DAY_IN_MS = 24 * 60 * 60 * 1000;

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const store = useStore();

const isLoading = ref(true);
const billing = ref(null);
const interval = ref('month');
const pendingAction = ref('');
const isWaitingForCheckout = ref(false);
const isWaitingForCredits = ref(false);
const planToSwitch = ref(null);
const switchDialogRef = ref(null);

const state = computed(() => billing.value?.state);
const isSubscribed = computed(() => state.value === 'subscribed');
// They picked a plan during the trial, and Stripe takes the first payment when the free days end.
const isBeforeFirstPayment = computed(
  () => isSubscribed.value && billing.value.subscription_status === 'trialing'
);
const isExempt = computed(() => state.value === 'exempt');

const formatDate = seconds =>
  new Date(seconds * 1000).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

const trialDaysLeft = computed(() => {
  const endsAt = billing.value?.trial_ends_at;
  if (!endsAt) return 0;
  return Math.max(0, Math.ceil((endsAt * 1000 - Date.now()) / DAY_IN_MS));
});

const planLabel = name => t(`BILLING_SETTINGS.PLANS.${name.toUpperCase()}`);

const statusMessage = computed(() => {
  const value = billing.value;
  if (!value) return '';
  if (state.value === 'trialing') {
    return t(
      'BILLING_SETTINGS.STATUS.TRIALING',
      { count: trialDaysLeft.value, date: formatDate(value.trial_ends_at) },
      trialDaysLeft.value
    );
  }
  if (state.value === 'locked') return t('BILLING_SETTINGS.STATUS.LOCKED');
  if (isExempt.value) return t('BILLING_SETTINGS.STATUS.EXEMPT');
  if (value.cancel_at_period_end) {
    return t('BILLING_SETTINGS.STATUS.CANCELS', {
      plan: planLabel(value.plan),
      date: formatDate(value.current_period_end),
    });
  }
  const key = isBeforeFirstPayment.value ? 'FIRST_PAYMENT' : 'RENEWS';
  return t(`BILLING_SETTINGS.STATUS.${key}`, {
    plan: planLabel(value.plan),
    interval: t(`BILLING_SETTINGS.INTERVAL.${value.interval.toUpperCase()}`),
    date: formatDate(value.current_period_end),
  });
});

const isPastDue = computed(
  () => billing.value?.subscription_status === 'past_due'
);

const errorMessage = error =>
  error?.response?.data?.error || t('BILLING_SETTINGS.ERROR');

const applyBilling = data => {
  billing.value = data;
  if (data.state === 'subscribed') interval.value = data.interval;
};

const wait = milliseconds =>
  new Promise(resolve => {
    setTimeout(resolve, milliseconds);
  });

const load = async () => {
  const { data } = await billingAPI.show();
  applyBilling(data);
  return data;
};

// The lock, the trial banner and the sidebar read the account and the profile, so refresh both.
const refreshAccount = () =>
  Promise.all([
    store.dispatch('accounts/get', { silent: true }),
    store.dispatch('setUser'),
  ]);

// Credits can arrive before or after the person comes back, so this only looks again for a while.
const waitForCredits = async () => {
  const { credits: before } = await load();
  isWaitingForCredits.value = true;
  isLoading.value = false;
  for (let attempt = 0; attempt < CREDITS_POLL_ATTEMPTS; attempt += 1) {
    // eslint-disable-next-line no-await-in-loop
    await wait(CHECKOUT_POLL_INTERVAL_MS);
    // eslint-disable-next-line no-await-in-loop
    const { credits: now } = await load();
    if (now.bought > before.bought) break;
  }
  isWaitingForCredits.value = false;
  router.replace({ query: {} });
};

const waitForCheckout = async () => {
  isWaitingForCheckout.value = true;
  for (let attempt = 0; attempt < CHECKOUT_POLL_ATTEMPTS; attempt += 1) {
    // eslint-disable-next-line no-await-in-loop
    const data = await load();
    if (data.state === 'subscribed') break;
    // eslint-disable-next-line no-await-in-loop
    await wait(CHECKOUT_POLL_INTERVAL_MS);
  }
  isWaitingForCheckout.value = false;
  await refreshAccount();
  router.replace({ query: {} });
};

const goTo = url => {
  window.location.assign(url);
};

// Asks for a page on Stripe and goes there.
const openStripe = async (action, request) => {
  pendingAction.value = action;
  try {
    const { data } = await request();
    goTo(data.url);
  } catch (error) {
    useAlert(errorMessage(error));
    pendingAction.value = '';
  }
};

const startCheckout = plan =>
  openStripe(plan, () =>
    billingAPI.checkout({ plan, interval: interval.value })
  );
const openPortal = () => openStripe('portal', () => billingAPI.portal());
const buyCredits = () => openStripe('credits', () => billingAPI.buyCredits());

const isCurrentPlan = name =>
  isSubscribed.value &&
  billing.value.plan === name &&
  billing.value.interval === interval.value;

const actionLabel = name => {
  if (isCurrentPlan(name)) return t('BILLING_SETTINGS.PLANS.CURRENT_PLAN');
  if (isSubscribed.value) {
    return t('BILLING_SETTINGS.PLANS.SWITCH', { plan: planLabel(name) });
  }
  return t('BILLING_SETTINGS.PLANS.CHOOSE', { plan: planLabel(name) });
};

const choosePlan = name => {
  if (!isSubscribed.value) {
    startCheckout(name);
    return;
  }
  planToSwitch.value = name;
  switchDialogRef.value?.open();
};

const switchDescription = computed(() =>
  isBeforeFirstPayment.value
    ? t('BILLING_SETTINGS.SWITCH_DIALOG.DESCRIPTION_BEFORE_FIRST_PAYMENT', {
        date: formatDate(billing.value.current_period_end),
      })
    : t('BILLING_SETTINGS.SWITCH_DIALOG.DESCRIPTION')
);

const confirmSwitch = async () => {
  const plan = planToSwitch.value;
  switchDialogRef.value?.close();
  pendingAction.value = plan;
  try {
    const { data } = await billingAPI.update({
      plan,
      interval: interval.value,
    });
    applyBilling(data);
    useAlert(t('BILLING_SETTINGS.PLANS.SWITCHED', { plan: planLabel(plan) }));
  } catch (error) {
    useAlert(errorMessage(error));
  } finally {
    pendingAction.value = '';
  }
};

const credits = computed(() => billing.value.credits);
const isUnlimited = computed(() => credits.value.limit === null);
const totalCredits = computed(() =>
  isUnlimited.value ? null : credits.value.used + credits.value.left
);
const isOutOfCredits = computed(() => credits.value.left === 0);

const creditsBreakdown = computed(() =>
  [
    ['CHATS', credits.value.chats],
    ['CALL_MINUTES', credits.value.call_minutes],
  ]
    .map(([key, count]) =>
      t(
        `BILLING_SETTINGS.USAGE.${key}`,
        { count: count.toLocaleString() },
        count
      )
    )
    .join(' · ')
);

const extraCreditsNote = computed(() =>
  credits.value.bought > 0
    ? t('BILLING_SETTINGS.USAGE.EXTRA_LEFT', {
        count: credits.value.bought.toLocaleString(),
      })
    : t('BILLING_SETTINGS.USAGE.EXTRA_OFFER')
);
const buyLabel = computed(() => {
  const { credits: count, price } = billing.value.credit_pack;
  return t('BILLING_SETTINGS.USAGE.BUY', {
    count,
    price: formatCurrencyAmount(price, 'usd', { maximumFractionDigits: 0 }),
  });
});

onMounted(async () => {
  try {
    if (route.query.checkout === 'success') {
      await waitForCheckout();
    } else if (route.query.checkout === 'credits') {
      await waitForCredits();
    } else {
      await load();
    }
  } catch (error) {
    useAlert(errorMessage(error));
  } finally {
    isLoading.value = false;
  }
});
</script>

<template>
  <SettingsLayout
    :is-loading="isLoading"
    :loading-message="t('BILLING_SETTINGS.LOADING')"
    :no-records-found="!billing"
    :no-records-message="t('BILLING_SETTINGS.UNAVAILABLE')"
  >
    <template #header>
      <BaseSettingsHeader
        :title="t('BILLING_SETTINGS.TITLE')"
        :description="t('BILLING_SETTINGS.DESCRIPTION')"
      />
    </template>
    <template #body>
      <div v-if="billing" class="flex flex-col gap-6 max-w-4xl">
        <Banner v-if="isWaitingForCheckout" color="blue">
          {{ t('BILLING_SETTINGS.CHECKOUT_WAITING') }}
        </Banner>
        <Banner v-else-if="isWaitingForCredits" color="blue">
          {{ t('BILLING_SETTINGS.CREDITS_WAITING') }}
        </Banner>
        <Banner v-else-if="state === 'locked'" color="ruby">
          {{ statusMessage }}
        </Banner>
        <Banner v-if="isPastDue" color="amber">
          {{ t('BILLING_SETTINGS.STATUS.PAST_DUE') }}
        </Banner>
        <Banner v-if="isOutOfCredits && state !== 'locked'" color="amber">
          {{
            isSubscribed
              ? t('BILLING_SETTINGS.USAGE.LIMIT_REACHED')
              : t('BILLING_SETTINGS.USAGE.LIMIT_REACHED_TRIAL')
          }}
        </Banner>

        <BillingCard
          :title="t('BILLING_SETTINGS.CURRENT.TITLE')"
          :description="state === 'locked' ? '' : statusMessage"
        >
          <template #action>
            <Button
              v-if="billing.has_customer"
              :label="t('BILLING_SETTINGS.MANAGE')"
              variant="outline"
              color="slate"
              :is-loading="pendingAction === 'portal'"
              @click="openPortal"
            />
          </template>
          <div class="px-5">
            <BillingMeter
              :title="t('BILLING_SETTINGS.USAGE.CREDITS')"
              :consumed="credits.used"
              :total-count="totalCredits"
            />
            <p class="mt-2 mb-0 text-sm text-n-slate-12">
              {{ creditsBreakdown }}
            </p>
            <p class="mt-1 mb-0 text-xs text-n-slate-11 text-pretty">
              {{ t('BILLING_SETTINGS.USAGE.NOTE') }}
              <template v-if="isSubscribed">
                {{
                  t('BILLING_SETTINGS.USAGE.RESETS', {
                    count: credits.limit.toLocaleString(),
                    date: formatDate(credits.resets_at),
                  })
                }}
              </template>
            </p>
          </div>
          <div
            v-if="isSubscribed"
            class="flex items-center justify-between gap-4 px-5 pt-5 border-t border-n-weak"
          >
            <div>
              <p class="m-0 text-sm font-medium text-n-slate-12">
                {{ t('BILLING_SETTINGS.USAGE.EXTRA_TITLE') }}
              </p>
              <p class="mt-1 mb-0 text-xs text-n-slate-11 text-pretty">
                {{ extraCreditsNote }}
              </p>
            </div>
            <Button
              :label="buyLabel"
              variant="outline"
              color="slate"
              class="shrink-0"
              :is-loading="pendingAction === 'credits'"
              :disabled="Boolean(pendingAction)"
              @click="buyCredits"
            />
          </div>
        </BillingCard>

        <template v-if="!isExempt">
          <div class="flex items-center justify-between gap-4">
            <span class="text-heading-3 text-n-slate-12">
              {{ t('BILLING_SETTINGS.PLANS.TITLE') }}
            </span>
            <div class="flex gap-1 p-1 rounded-lg bg-n-alpha-1">
              <Button
                :label="t('BILLING_SETTINGS.INTERVAL.MONTHLY')"
                size="sm"
                :variant="interval === 'month' ? 'solid' : 'ghost'"
                color="slate"
                @click="interval = 'month'"
              />
              <Button
                :label="t('BILLING_SETTINGS.INTERVAL.YEARLY')"
                size="sm"
                :variant="interval === 'year' ? 'solid' : 'ghost'"
                color="slate"
                @click="interval = 'year'"
              />
            </div>
          </div>
          <p v-if="billing.first_charge_at" class="m-0 text-sm text-n-slate-12">
            {{
              t('BILLING_SETTINGS.PLANS.FREE_UNTIL', {
                date: formatDate(billing.first_charge_at),
              })
            }}
          </p>
          <div class="grid grid-cols-1 gap-4 md:grid-cols-3">
            <PlanCard
              v-for="plan in billing.plans"
              :key="plan.name"
              :plan="plan"
              :interval="interval"
              :is-current="isCurrentPlan(plan.name)"
              :action-label="actionLabel(plan.name)"
              :is-loading="pendingAction === plan.name"
              :disabled="isCurrentPlan(plan.name) || Boolean(pendingAction)"
              @choose="choosePlan"
            />
          </div>
          <p class="text-sm text-n-slate-11">
            {{ t('BILLING_SETTINGS.PLANS.FOOTNOTE') }}
          </p>
        </template>
      </div>

      <Dialog
        ref="switchDialogRef"
        type="alert"
        :title="t('BILLING_SETTINGS.SWITCH_DIALOG.TITLE')"
        :description="switchDescription"
        :confirm-button-label="t('BILLING_SETTINGS.SWITCH_DIALOG.CONFIRM')"
        @confirm="confirmSwitch"
      />
    </template>
  </SettingsLayout>
</template>
