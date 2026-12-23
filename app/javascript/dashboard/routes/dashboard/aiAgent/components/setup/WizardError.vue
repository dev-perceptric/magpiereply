<script setup>
defineProps({ message: { type: String, required: true } });
</script>

<template>
  <p
    role="alert"
    class="flex items-start gap-2 px-3 py-2.5 m-0 rounded-lg bg-n-ruby-2 text-body-main text-n-ruby-11 text-pretty"
  >
    <span
      class="i-lucide-circle-alert size-4 mt-0.5 shrink-0"
      aria-hidden="true"
    />
    {{ message }}
  </p>
</template>
