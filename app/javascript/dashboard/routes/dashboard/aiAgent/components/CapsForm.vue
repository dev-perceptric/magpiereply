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

watch(
  () => [props.monthlyCapUsd, props.conversationCapUsd],
  ([monthlyCap, conversationCap]) => {
    monthly.value = monthlyCap;
    conversation.value = conversationCap ?? '';
  }
);

const isBlank = value => value === '' || value === null;

// A number inside the range, or null when the value is missing or outside it.
const amountWithin = (value, { min, max }) => {
  if (isBlank(value)) return null;
  const amount = Number(value);
  return Number.isFinite(amount) && amount >= min && amount <= max
    ? amount
    : null;
};

const save = async () => {
  saveError.value = '';
  const monthlyCap = amountWithin(monthly.value, MONTHLY_RANGE);
  const conversationBlank = isBlank(conversation.value);
  const conversationCap = conversationBlank
    ? null
    : amountWithin(conversation.value, CONVERSATION_RANGE);
  monthlyError.value =
    monthlyCap === null ? t('AI_AGENT.SPEND.CAPS.MONTHLY_ERROR') : '';
  conversationError.value =
    !conversationBlank && conversationCap === null
      ? t('AI_AGENT.SPEND.CAPS.CONVERSATION_ERROR')
      : '';
  if (monthlyError.value || conversationError.value) return;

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
          type="number"
          min="0"
          max="100000"
          :label="t('AI_AGENT.SPEND.CAPS.MONTHLY')"
          :message="monthlyError || t('AI_AGENT.SPEND.CAPS.MONTHLY_HINT')"
          :message-type="monthlyError ? 'error' : 'info'"
        />
      </div>
      <div data-test="conversation-cap">
        <Input
          v-model="conversation"
          type="number"
          min="0.01"
          max="1000"
          :label="t('AI_AGENT.SPEND.CAPS.CONVERSATION')"
          :placeholder="t('AI_AGENT.SPEND.CAPS.CONVERSATION_PLACEHOLDER')"
          :message="
            conversationError || t('AI_AGENT.SPEND.CAPS.CONVERSATION_HINT')
          "
          :message-type="conversationError ? 'error' : 'info'"
        />
      </div>
    </div>
    <p v-if="saveError" role="alert" class="text-body-main text-n-ruby-11">
      {{ saveError }}
    </p>
    <div>
      <Button
        type="submit"
        :label="t('AI_AGENT.SPEND.CAPS.SAVE')"
        :is-loading="saving"
        data-test="save-caps"
      />
    </div>
  </form>
</template>
