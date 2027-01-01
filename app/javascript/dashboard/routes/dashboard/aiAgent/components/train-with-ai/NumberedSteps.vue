<script setup>
// Steps in order. Each step is { key, text }, and can hold more under its words through a slot named after its key.
defineProps({
  steps: { type: Array, required: true },
});
</script>

<template>
  <ol class="flex flex-col gap-4 p-0 m-0 list-none reset-base">
    <li
      v-for="(step, index) in steps"
      :key="step.key"
      class="flex items-start gap-3"
    >
      <span
        aria-hidden="true"
        class="grid rounded-full place-content-center size-6 shrink-0 text-label-small bg-n-teal-3 text-n-teal-11"
      >
        {{ index + 1 }}
      </span>
      <div class="flex flex-col flex-1 min-w-0 gap-3 pt-0.5">
        <p class="m-0 text-body-main text-n-slate-12 text-pretty">
          {{ step.text }}
        </p>
        <slot :name="step.key" />
      </div>
    </li>
  </ol>
</template>
