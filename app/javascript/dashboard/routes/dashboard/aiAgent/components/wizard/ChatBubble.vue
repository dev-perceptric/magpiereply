<script setup>
defineProps({
  from: {
    type: String,
    default: 'magpie',
    validator: value => ['magpie', 'customer'].includes(value),
  },
});
</script>

<template>
  <p
    class="max-w-[86%] px-3.5 py-2.5 m-0 rounded-xl text-body-main whitespace-pre-line break-words text-pretty motion-safe:animate-fade-in"
    :class="
      from === 'customer'
        ? 'self-end bg-n-teal-9 text-white'
        : 'self-start bg-n-alpha-2 text-n-slate-12'
    "
  >
    <slot />
  </p>
</template>
