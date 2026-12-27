<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from 'dashboard/components-next/button/Button.vue';
import { formatCurrencyAmount } from 'dashboard/constants/billing';

const props = defineProps({
  plan: { type: Object, required: true },
  interval: { type: String, required: true },
  isCurrent: { type: Boolean, default: false },
  actionLabel: { type: String, required: true },
  isLoading: { type: Boolean, default: false },
  disabled: { type: Boolean, default: false },
});

const emit = defineEmits(['choose']);

const { t } = useI18n();

const MONTHS_IN_YEAR = 12;

// Yearly plans show their price per month, as on the pricing page.
const monthlyPrice = computed(() => {
  const price = props.plan.price[props.interval];
  const perMonth = props.interval === 'year' ? price / MONTHS_IN_YEAR : price;
  return formatCurrencyAmount(perMonth, 'usd', { maximumFractionDigits: 0 });
});
</script>

<template>
  <div
    class="flex flex-col gap-4 p-5 rounded-xl border bg-n-solid-2"
    :class="isCurrent ? 'border-n-brand' : 'border-n-weak'"
  >
    <div class="flex items-center justify-between gap-2">
      <span class="text-heading-3 text-n-slate-12">
        {{ t(`BILLING_SETTINGS.PLANS.${plan.name.toUpperCase()}`) }}
      </span>
      <span
        v-if="isCurrent"
        class="text-xs font-medium uppercase tracking-wider text-n-blue-11"
      >
        {{ t('BILLING_SETTINGS.PLANS.CURRENT') }}
      </span>
    </div>
    <div class="flex items-baseline gap-1">
      <span class="text-3xl font-medium text-n-slate-12 tabular-nums">
        {{ monthlyPrice }}
      </span>
      <span class="text-sm text-n-slate-11">
        {{ t('BILLING_SETTINGS.PLANS.PER_MONTH') }}
      </span>
    </div>
    <ul class="flex flex-col gap-1 list-none text-sm text-n-slate-11">
      <li>{{ t('BILLING_SETTINGS.PLANS.TEAMMATES') }}</li>
      <li>
        {{
          t('BILLING_SETTINGS.PLANS.AI_CONVERSATIONS', {
            count: plan.ai_conversations.toLocaleString(),
          })
        }}
      </li>
      <li>
        {{
          t('BILLING_SETTINGS.PLANS.STAFF_USES', {
            count: plan.staff_uses.toLocaleString(),
          })
        }}
      </li>
      <li>{{ t('BILLING_SETTINGS.PLANS.EVERYTHING') }}</li>
    </ul>
    <Button
      :label="actionLabel"
      :variant="isCurrent ? 'outline' : 'solid'"
      :is-loading="isLoading"
      :disabled="disabled"
      @click="emit('choose', plan.name)"
    />
  </div>
</template>
