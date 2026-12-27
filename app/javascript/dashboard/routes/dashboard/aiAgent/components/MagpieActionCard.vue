<script setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { dateFormat } from 'shared/helpers/timeHelper';
import Button from 'dashboard/components-next/button/Button.vue';
import TextArea from 'dashboard/components-next/textarea/TextArea.vue';
import {
  MAX_REFUND_MESSAGE,
  REFUND_LOOKS,
  REFUND_STATUS,
} from '../constants/refunds';

// One refund or change Magpie proposed: what it's about, what to look out for, and the decision.
const props = defineProps({
  action: { type: Object, required: true },
  // The decision on its way, such as 'approve'.
  pending: { type: String, default: '' },
});
const emit = defineEmits(['decide']);

const { t } = useI18n();
const PAYMENT_TIME = 'MMM d, yyyy, h:mm a';

const customerMessage = ref(props.action.customer_message);

const status = computed(() => props.action.status);
const look = computed(() => REFUND_LOOKS[status.value]);
const isWaiting = computed(() =>
  [REFUND_STATUS.AWAITING_CUSTOMER, REFUND_STATUS.AWAITING_APPROVAL].includes(
    status.value
  )
);
const isRefund = computed(() => props.action.kind === 'stripe_refund');
const title = computed(() => {
  const key = status.value.toUpperCase();
  return isRefund.value
    ? t(`AI_AGENT.REFUNDS.STATUS.${key}`, {
        amount: props.action.amount,
        name: props.action.decided_by,
      })
    : t(`AI_AGENT.CHANGES.STATUS.${key}`, {
        change: props.action.name,
        name: props.action.decided_by,
      });
});
const paymentRow = (label, payment) => ({
  label,
  value: t('AI_AGENT.REFUNDS.PAYMENT', {
    amount: props.action.amount,
    time: dateFormat(payment.created, PAYMENT_TIME),
    description: payment.description,
  }),
});
const rows = computed(() => {
  const { original, target, values } = props.action;
  if (!isRefund.value) return values;
  return [
    ...(original ? [paymentRow(t('AI_AGENT.REFUNDS.ORIGINAL'), original)] : []),
    ...(target ? [paymentRow(t('AI_AGENT.REFUNDS.DUPLICATE'), target)] : []),
  ];
});
const canApprove = computed(() => {
  const length = customerMessage.value.trim().length;
  return length > 0 && length <= MAX_REFUND_MESSAGE;
});

const decide = decision => emit('decide', { decision });
const approve = () =>
  emit('decide', {
    decision: 'approve',
    customerMessage: customerMessage.value.trim(),
  });
</script>

<template>
  <section
    :aria-label="title"
    class="flex flex-col gap-3 p-3 rounded-xl bg-n-solid-1 outline outline-1 outline-n-weak animate-fade-in"
  >
    <header class="flex items-center gap-2">
      <span
        class="size-4 shrink-0"
        :class="[look.icon, look.color]"
        aria-hidden="true"
      />
      <h3 class="m-0 text-body-main font-medium text-n-slate-12">
        {{ title }}
      </h3>
    </header>
    <p v-if="action.reason" class="m-0 text-body-main text-n-slate-11">
      {{ action.reason }}
    </p>
    <dl
      v-if="isWaiting && rows.length"
      class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 m-0 text-body-main"
    >
      <template v-for="{ label, value } in rows" :key="label">
        <dt class="text-n-slate-11">{{ label }}</dt>
        <dd class="m-0 text-n-slate-12 break-words">{{ value }}</dd>
      </template>
    </dl>
    <template v-if="isWaiting">
      <p
        v-for="warning in action.warnings"
        :key="warning"
        class="flex gap-1.5 m-0 text-body-main text-n-amber-11"
      >
        <span
          class="i-lucide-triangle-alert size-4 shrink-0 mt-0.5"
          aria-hidden="true"
        />
        {{ warning }}
      </p>
    </template>
    <template v-if="action.can_decide">
      <template v-if="isWaiting">
        <TextArea
          v-model="customerMessage"
          :label="
            isRefund
              ? t('AI_AGENT.REFUNDS.MESSAGE')
              : t('AI_AGENT.CHANGES.MESSAGE')
          "
          auto-height
          min-height="2.5rem"
          max-height="8rem"
          :max-length="MAX_REFUND_MESSAGE"
        />
        <footer class="flex flex-wrap items-center justify-end gap-2">
          <Button
            :label="t('AI_AGENT.REFUNDS.REJECT')"
            variant="ghost"
            color="slate"
            size="sm"
            :disabled="!!pending"
            :is-loading="pending === 'reject'"
            @click="decide('reject')"
          />
          <Button
            :label="
              isRefund
                ? t('AI_AGENT.REFUNDS.APPROVE', { amount: action.amount })
                : t('AI_AGENT.CHANGES.APPROVE')
            "
            color="teal"
            size="sm"
            :disabled="!canApprove || !!pending"
            :is-loading="pending === 'approve'"
            @click="approve"
          />
        </footer>
      </template>
      <footer
        v-else-if="status === REFUND_STATUS.BY_HAND"
        class="flex flex-wrap items-center justify-end gap-2"
      >
        <Button
          :label="t('AI_AGENT.REFUNDS.CANCEL')"
          variant="ghost"
          color="slate"
          size="sm"
          :disabled="!!pending"
          :is-loading="pending === 'cancel'"
          @click="decide('cancel')"
        />
        <Button
          :label="t('AI_AGENT.REFUNDS.DONE')"
          variant="faded"
          color="slate"
          size="sm"
          :disabled="!!pending"
          :is-loading="pending === 'done'"
          @click="decide('done')"
        />
        <a
          :href="action.stripe_url"
          target="_blank"
          rel="noopener noreferrer"
          class="inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-sm font-medium bg-n-teal-9 text-white hover:brightness-110 hover:text-white focus-visible:outline-2 focus-visible:outline-n-teal-9"
        >
          {{ t('AI_AGENT.REFUNDS.OPEN_STRIPE') }}
          <span class="i-lucide-external-link size-3.5" aria-hidden="true" />
        </a>
      </footer>
      <footer
        v-else-if="status === REFUND_STATUS.FAILED"
        class="flex justify-end"
      >
        <Button
          :label="t('AI_AGENT.REFUNDS.TRY_AGAIN')"
          variant="faded"
          color="slate"
          size="sm"
          :disabled="!!pending"
          :is-loading="pending === 'try_again'"
          @click="decide('try_again')"
        />
      </footer>
    </template>
  </section>
</template>
