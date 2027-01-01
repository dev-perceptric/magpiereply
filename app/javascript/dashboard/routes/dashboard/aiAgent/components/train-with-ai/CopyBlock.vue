<script setup>
import CopyButton from '../CopyButton.vue';

// Text to copy into another app, shown in full so people can read it first.
defineProps({
  text: { type: String, required: true },
  label: { type: String, required: true },
  copyLabel: { type: String, required: true },
});
</script>

<template>
  <div class="flex flex-col items-start gap-3 p-3 rounded-lg bg-n-alpha-2">
    <pre
      tabindex="0"
      :aria-label="label"
      class="w-full p-0 m-0 overflow-y-auto font-mono break-words whitespace-pre-wrap bg-transparent border-0 reset-base max-h-72 text-label-small text-n-slate-12"
      >{{ text }}</pre
    >
    <CopyButton :text="text" :label="copyLabel" />
  </div>
</template>
