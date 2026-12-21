<script setup>
// A field's label with an icon in front and, when there's more to say, an info icon
// that shows the explanation on hover or focus instead of a line of text under it.
defineProps({
  icon: { type: String, default: '' },
  label: { type: String, required: true },
  hint: { type: String, default: '' },
  // The id of the field this labels.
  for: { type: String, default: '' },
});
</script>

<template>
  <label
    :for="$props.for || undefined"
    class="flex items-center gap-1.5 mb-1 text-label-small font-medium text-n-slate-12 text-pretty"
  >
    <span
      v-if="icon"
      class="size-3.5 shrink-0 text-n-teal-10"
      :class="icon"
      aria-hidden="true"
    />
    {{ label }}
    <span
      v-if="hint"
      v-tooltip.top="hint"
      role="img"
      tabindex="0"
      :aria-label="hint"
      class="i-lucide-info size-3.5 shrink-0 text-n-slate-9 cursor-help outline-none focus-visible:text-n-teal-10"
    />
  </label>
</template>
