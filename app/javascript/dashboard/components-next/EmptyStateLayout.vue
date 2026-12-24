<script setup>
import Policy from 'dashboard/components/policy.vue';
import HairlineFigure from 'dashboard/components-next/hairline/HairlineFigure.vue';

// The one empty screen of the dashboard: a line drawing, what's missing, and what to do about it.
defineProps({
  // A name from hairline/figures.
  figure: { type: String, required: true },
  tone: { type: String, default: 'blue' },
  title: { type: String, required: true },
  subtitle: { type: String, default: '' },
  actionPerms: { type: Array, default: () => [] },
});
</script>

<template>
  <section
    class="flex flex-col items-center justify-center w-full px-6 pt-6 pb-14 text-center"
  >
    <HairlineFigure :name="figure" :tone="tone" once class="!w-64" />
    <h2 class="mb-0 mt-1 text-heading-2 text-n-slate-12 text-balance">
      {{ title }}
    </h2>
    <p
      v-if="subtitle"
      class="max-w-sm mb-0 mt-1.5 text-body-para text-n-slate-11 text-balance"
    >
      {{ subtitle }}
    </p>
    <Policy
      v-if="$slots.actions && actionPerms.length"
      :permissions="actionPerms"
      class="mt-5"
    >
      <slot name="actions" />
    </Policy>
    <div v-else-if="$slots.actions" class="mt-5">
      <slot name="actions" />
    </div>
  </section>
</template>
