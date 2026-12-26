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

// One refund Magpie proposed: both payments, what to look out for, and the decision.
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
const title = computed(() =>
  t(`AI_AGENT.REFUNDS.STATUS.${status.value.toUpperCase()}`, {
    amount: props.action.amount,
    name: props.action.decided_by,
  })
);
const payments = computed(() =>
  [
    { label: t('AI_AGENT.REFUNDS.ORIGINAL'), payment: props.action.original },
    { label: t('AI_AGENT.REFUNDS.DUPLICATE'), payment: props.action.target },
  ].filter(({ payment }) => payment)
);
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
      v-if="isWaiting && payments.length"
      class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 m-0 text-body-main"
    >
      <template v-for="{ label, payment } in payments" :key="payment.id">
        <dt class="text-n-slate-11">{{ label }}</dt>
        <dd class="m-0 text-n-slate-12 break-words">
          {{
            t('AI_AGENT.REFUNDS.PAYMENT', {
              amount: action.amount,
              time: dateFormat(payment.created, PAYMENT_TIME),
              description: payment.description,
            })
          }}
        </dd>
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
          :label="t('AI_AGENT.REFUNDS.MESSAGE')"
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
            :label="t('AI_AGENT.REFUNDS.APPROVE', { amount: action.amount })"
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
