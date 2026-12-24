<script setup>
import Spinner from 'dashboard/components-next/spinner/Spinner.vue';

defineProps({
  message: { type: String, default: '' },
});
</script>

<template>
  <div
    class="flex flex-col items-center justify-center gap-3 p-8"
    role="status"
  >
    <Spinner class="text-n-blue-11" />
    <p v-if="message" class="mb-0 text-center text-body-main text-n-slate-11">
      {{ message }}
    </p>
  </div>
</template>
