<script setup>
import { computed } from 'vue';

// The chat as a customer sees it. The messages go in the slot, and anything to type with goes in `footer`.
const props = defineProps({
  name: { type: String, required: true },
  site: { type: String, default: '' },
});
const initial = computed(() => props.name.trim().charAt(0).toUpperCase());
</script>

<template>
  <div
    data-test="chat"
    class="flex flex-col w-full max-w-sm overflow-hidden shadow-lg rounded-xl bg-n-solid-1"
  >
    <div class="flex items-center gap-3 px-4 py-3.5 bg-n-teal-9 text-white">
      <span
        aria-hidden="true"
        class="grid font-semibold bg-white rounded-full place-content-center size-9 shrink-0 text-n-teal-9"
      >
        {{ initial }}
      </span>
      <span class="flex flex-col min-w-0">
        <span class="font-semibold truncate">{{ name }}</span>
        <span v-if="site" class="truncate text-label-small">{{ site }}</span>
      </span>
    </div>
    <div
      class="flex flex-col gap-2.5 p-4 overflow-y-auto min-h-60 max-h-96"
      aria-live="polite"
    >
      <slot />
    </div>
    <slot name="footer" />
  </div>
</template>
