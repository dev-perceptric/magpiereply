<script setup>
import AppLogo from '../AppLogo.vue';

// Something Magpie can learn from. Pressing it adds it, or adds more.
defineProps({
  title: { type: String, required: true },
  help: { type: String, default: '' },
  // Either a lucide icon or the key of an app with a logo.
  icon: { type: String, default: '' },
  app: { type: String, default: '' },
  // What's there so far, such as "24 pages". Empty until something is added.
  status: { type: String, default: '' },
  tone: {
    type: String,
    default: 'ready',
    validator: value => ['ready', 'reading', 'failed'].includes(value),
  },
  addLabel: { type: String, required: true },
  isBusy: { type: Boolean, default: false },
});
const emit = defineEmits(['add']);

const TONES = {
  ready: { text: 'text-n-teal-11', icon: 'i-lucide-circle-check' },
  reading: {
    text: 'text-n-slate-11',
    icon: 'i-lucide-loader-circle motion-safe:animate-spin',
  },
  failed: { text: 'text-n-ruby-11', icon: 'i-lucide-circle-alert' },
};
</script>

<template>
  <button
    type="button"
    :disabled="isBusy"
    class="flex items-center w-full gap-3.5 px-3.5 py-3 text-start rounded-xl outline outline-1 transition-colors duration-150 hover:outline-n-teal-9 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-n-teal-9 disabled:opacity-60"
    :class="
      status && tone !== 'failed'
        ? 'outline-n-teal-7 bg-n-teal-2'
        : 'outline-n-weak bg-n-solid-1'
    "
    @click="emit('add')"
  >
    <AppLogo v-if="app" :app="app" class="!size-9" />
    <span
      v-else
      class="grid rounded-lg place-content-center size-9 shrink-0 bg-n-alpha-2 text-n-slate-11"
    >
      <span :class="icon" class="size-5" aria-hidden="true" />
    </span>
    <span class="flex flex-col flex-1 min-w-0">
      <span class="text-base font-medium text-n-slate-12">{{ title }}</span>
      <span
        class="text-body-main text-n-slate-11"
        :class="{ truncate: tone !== 'failed' }"
      >
        {{ help }}
      </span>
    </span>
    <span
      v-if="status"
      class="flex items-center gap-1.5 shrink-0 text-body-main"
      :class="TONES[tone].text"
    >
      <span :class="TONES[tone].icon" class="size-4" aria-hidden="true" />
      {{ status }}
    </span>
    <span
      v-else
      class="flex items-center gap-1 font-medium shrink-0 text-body-main text-n-teal-11"
    >
      <span class="i-lucide-plus size-4" aria-hidden="true" />
      {{ addLabel }}
    </span>
  </button>
</template>
