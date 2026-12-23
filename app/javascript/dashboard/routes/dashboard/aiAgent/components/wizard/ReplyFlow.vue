<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

// The four stops a reply makes on its way to the customer. The third is where Draft and Auto differ.
const props = defineProps({
  mode: { type: String, required: true },
});
const { t } = useI18n();

const stops = computed(() => [
  { key: 'ASKS', label: t('AI_AGENT.SETUP_WIZARD.REPLIES.FLOW.ASKS') },
  { key: 'WRITES', label: t('AI_AGENT.SETUP_WIZARD.REPLIES.FLOW.WRITES') },
  {
    key: 'CHECK',
    label:
      props.mode === 'auto'
        ? t('AI_AGENT.SETUP_WIZARD.REPLIES.FLOW.CHECKS_PASS')
        : t('AI_AGENT.SETUP_WIZARD.REPLIES.FLOW.YOU_CHECK'),
  },
  { key: 'GETS', label: t('AI_AGENT.SETUP_WIZARD.REPLIES.FLOW.GETS') },
]);
</script>

<template>
  <ol
    :aria-label="t('AI_AGENT.SETUP_WIZARD.REPLIES.FLOW.LABEL')"
    class="grid w-full max-w-lg grid-cols-2 gap-2 p-0 m-0 list-none reset-base sm:grid-cols-4"
  >
    <li
      v-for="stop in stops"
      :key="stop.key"
      class="grid px-2 py-3 text-center rounded-lg place-items-center outline text-body-main bg-n-solid-1 text-n-slate-12 text-balance"
      :class="
        stop.key === 'CHECK'
          ? 'outline-2 outline-n-teal-9 font-medium'
          : 'outline-1 outline-n-weak'
      "
    >
      {{ stop.label }}
    </li>
  </ol>
</template>
