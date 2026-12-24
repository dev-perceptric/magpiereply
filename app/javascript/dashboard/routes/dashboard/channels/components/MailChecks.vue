<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

// The two things a mailbox has to do, each with how its check went.
const props = defineProps({
  // { receive, send }, each 'waiting', 'checking', 'ok' or 'failed'.
  checks: { type: Object, required: true },
});
const { t } = useI18n();

const LOOKS = {
  waiting: ['i-lucide-circle-dashed', 'text-n-slate-9'],
  checking: [
    'i-lucide-loader-circle motion-safe:animate-spin',
    'text-n-slate-11',
  ],
  ok: ['i-lucide-circle-check', 'text-n-teal-11'],
  failed: ['i-lucide-circle-x', 'text-n-ruby-11'],
};

const rows = computed(() => [
  {
    key: 'receive',
    icon: 'i-lucide-mail-open',
    label: t('CHANNELS_PAGE.WIZARD.MAILBOX.RECEIVING'),
    state: props.checks.receive,
  },
  {
    key: 'send',
    icon: 'i-lucide-send',
    label: t('CHANNELS_PAGE.WIZARD.MAILBOX.SENDING'),
    state: props.checks.send,
  },
]);
</script>

<template>
  <ul
    aria-live="polite"
    class="flex flex-col w-full max-w-sm p-0 m-0 overflow-hidden list-none divide-y shadow-lg reset-base rounded-xl bg-n-solid-1 divide-n-weak"
  >
    <li
      v-for="row in rows"
      :key="row.key"
      class="flex items-center gap-3.5 px-4 py-4"
    >
      <span
        class="grid rounded-lg place-content-center size-9 shrink-0 bg-n-teal-3 text-n-teal-11"
      >
        <span :class="row.icon" class="size-5" aria-hidden="true" />
      </span>
      <span class="flex flex-col flex-1 min-w-0">
        <span class="text-base font-medium text-n-slate-12">
          {{ row.label }}
        </span>
        <span class="text-body-main" :class="LOOKS[row.state][1]">
          {{
            t(`CHANNELS_PAGE.WIZARD.MAILBOX.STATES.${row.state.toUpperCase()}`)
          }}
        </span>
      </span>
      <span
        :class="LOOKS[row.state]"
        class="size-5 shrink-0"
        aria-hidden="true"
      />
    </li>
  </ul>
</template>
