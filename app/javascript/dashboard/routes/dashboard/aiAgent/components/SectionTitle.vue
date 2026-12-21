<script setup>
// A section heading inside a page: a green icon, the title, then anything in the
// slot, such as a count. Every section gets an icon, so no heading is bare words.
defineProps({
  icon: { type: String, required: true },
  title: { type: String, required: true },
});
</script>

<template>
  <h2 class="flex items-center gap-2 m-0 text-heading-2 text-n-slate-12">
    <span
      class="size-4 shrink-0 text-n-teal-10"
      :class="icon"
      aria-hidden="true"
    />
    {{ title }}
    <slot />
  </h2>
</template>
