<script setup>
import { ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useAlert } from 'dashboard/composables';
import aiAgentAPI from 'dashboard/api/aiAgent';
import Button from 'dashboard/components-next/button/Button.vue';
import Input from 'dashboard/components-next/input/Input.vue';

const props = defineProps({
  // Both arrive as text with 2 decimals; the conversation limit is null when there is none.
  monthlyCapUsd: { type: String, required: true },
  conversationCapUsd: { type: String, default: null },
  // On a paid plan, the most the monthly limit can be.
  planBudgetUsd: { type: String, default: null },
});
const emit = defineEmits(['saved']);

const MONTHLY_RANGE = { min: 0, max: 100000 };
const CONVERSATION_RANGE = { min: 0.01, max: 1000 };

const { t } = useI18n();

const monthly = ref(props.monthlyCapUsd);
const conversation = ref(props.conversationCapUsd ?? '');
const monthlyError = ref('');
const conversationError = ref('');
const saveError = ref('');
const saving = ref(false);

// Separate sources, so a reload that brings back the same limits leaves
// unsaved edits alone.
watch(
  [() => props.monthlyCapUsd, () => props.conversationCapUsd],
  ([monthlyCap, conversationCap]) => {
    monthly.value = monthlyCap;
    conversation.value = conversationCap ?? '';
  }
);

// Dollars with at most 2 decimals: "25", "25.5", "25.50" or ".50".
const DOLLARS = /^(\d+(\.\d{0,2})?|\.\d{1,2})$/;

// Checks one field. Returns the amount as a number, or the error to show.
const checkAmount = (value, { min, max }, rangeError) => {
  const text = String(value ?? '').trim();
  if (!DOLLARS.test(text)) {
    return { error: t('AI_AGENT.SPEND.CAPS.FORMAT_ERROR') };
  }
  const amount = Number(text);
  if (amount < min || amount > max) return { error: rangeError };
  return { amount };
};

const isBlank = value => String(value ?? '').trim() === '';

const save = async () => {
  saveError.value = '';
  const planMax = props.planBudgetUsd && Number(props.planBudgetUsd);
  const monthlyCheck = planMax
    ? checkAmount(
        monthly.value,
        { min: 0, max: planMax },
        t('AI_AGENT.SPEND.CAPS.MONTHLY_PLAN_ERROR', { max: `$${planMax}` })
      )
    : checkAmount(
        monthly.value,
        MONTHLY_RANGE,
        t('AI_AGENT.SPEND.CAPS.MONTHLY_ERROR')
      );
  const conversationCheck = isBlank(conversation.value)
    ? { amount: null }
    : checkAmount(
        conversation.value,
        CONVERSATION_RANGE,
        t('AI_AGENT.SPEND.CAPS.CONVERSATION_ERROR')
      );
  monthlyError.value = monthlyCheck.error || '';
  conversationError.value = conversationCheck.error || '';
  if (monthlyError.value || conversationError.value) return;

  const monthlyCap = monthlyCheck.amount;
  const conversationCap = conversationCheck.amount;
  saving.value = true;
  try {
    await aiAgentAPI.setCaps({
      monthlyCapUsd: monthlyCap,
      conversationCapUsd: conversationCap,
    });
    useAlert(t('AI_AGENT.SPEND.CAPS.SAVED'));
    emit('saved');
  } catch {
    saveError.value = t('AI_AGENT.SPEND.CAPS.SAVE_ERROR');
  } finally {
    saving.value = false;
  }
};
</script>

<template>
  <form
    class="flex flex-col gap-4 p-4 outline outline-1 -outline-offset-1 outline-n-weak rounded-xl"
    novalidate
    @submit.prevent="save"
  >
    <span class="text-heading-3 text-n-slate-12">
      {{ t('AI_AGENT.SPEND.CAPS.TITLE') }}
    </span>
    <div class="grid gap-4 sm:grid-cols-2">
      <div data-test="monthly-cap">
        <Input
          v-model="monthly"
          type="text"
          inputmode="decimal"
          :label="t('AI_AGENT.SPEND.CAPS.MONTHLY')"
          :message="monthlyError || t('AI_AGENT.SPEND.CAPS.MONTHLY_HINT')"
          :message-type="monthlyError ? 'error' : 'info'"
        />
      </div>
      <div data-test="conversation-cap">
        <Input
          v-model="conversation"
          type="text"
          inputmode="decimal"
          :label="t('AI_AGENT.SPEND.CAPS.CONVERSATION')"
          :placeholder="t('AI_AGENT.SPEND.CAPS.CONVERSATION_PLACEHOLDER')"
          :message="
            conversationError || t('AI_AGENT.SPEND.CAPS.CONVERSATION_HINT')
          "
          :message-type="conversationError ? 'error' : 'info'"
        />
      </div>
    </div>
    <p
      v-if="saveError"
      role="alert"
      class="text-body-main text-n-ruby-11 text-pretty"
    >
      {{ saveError }}
    </p>
    <div>
      <Button
        color="teal"
        type="submit"
        :label="t('AI_AGENT.SPEND.CAPS.SAVE')"
        :is-loading="saving"
        data-test="save-caps"
      />
    </div>
  </form>
</template>
