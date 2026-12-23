<script setup>
import { useI18n } from 'vue-i18n';

// A drawing of the customer's own website, with the chat bubble in its corner once `hasChat` is true.
defineProps({
  address: { type: String, default: '' },
  hasChat: { type: Boolean, default: false },
});
const { t } = useI18n();
</script>

<template>
  <div
    aria-hidden="true"
    class="relative flex flex-col self-stretch flex-1 mt-4 -mb-6 overflow-hidden shadow-lg -me-6 ms-4 min-h-80 rounded-ss-xl bg-n-solid-1"
  >
    <div class="flex items-center gap-1.5 px-3.5 py-3 border-b border-n-weak">
      <span
        v-for="dot in 3"
        :key="dot"
        class="rounded-full size-2.5 bg-n-slate-5"
      />
      <span
        class="flex-1 min-w-0 px-3.5 py-1 truncate rounded-full ms-2 text-body-main bg-n-alpha-2 text-n-slate-11"
      >
        {{ address || t('AI_AGENT.SETUP_WIZARD.WEBSITE.PLACEHOLDER') }}
      </span>
    </div>
    <div class="flex flex-col gap-3.5 p-6">
      <span class="text-xl font-semibold tracking-tight text-n-slate-12">
        {{ t('AI_AGENT.SETUP_WIZARD.PICTURE.HEADLINE') }}
      </span>
      <span class="w-3/4 h-2 rounded-full bg-n-alpha-2" />
      <span class="h-28 rounded-xl bg-n-teal-3" />
      <span class="w-11/12 h-2 rounded-full bg-n-alpha-2" />
      <span class="w-3/5 h-2 rounded-full bg-n-alpha-2" />
      <span class="grid grid-cols-3 gap-3 mt-2">
        <span
          v-for="card in 3"
          :key="card"
          class="h-20 rounded-lg bg-n-alpha-2"
        />
      </span>
    </div>
    <span
      :key="String(hasChat)"
      class="absolute grid rounded-full place-content-center size-14 bottom-6 end-7"
      :class="
        hasChat
          ? 'bg-n-teal-9 text-white shadow-lg motion-safe:animate-pop-in'
          : 'outline-dashed outline-2 -outline-offset-2 outline-n-slate-7 bg-n-solid-1 text-n-slate-8'
      "
    >
      <span class="i-lucide-message-circle size-6" />
    </span>
  </div>
</template>
