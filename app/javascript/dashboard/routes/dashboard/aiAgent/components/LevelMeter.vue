<script setup>
defineProps({
  // How many of the three bars are filled.
  level: {
    type: Number,
    required: true,
    validator: v => [1, 2, 3].includes(v),
  },
  label: { type: String, default: '' },
});
</script>

<template>
  <span class="flex items-end gap-0.5 h-3" role="img" :aria-label="label">
    <span
      v-for="bar in 3"
      :key="bar"
      :data-test="bar <= level ? 'weight-bar-on' : 'weight-bar-off'"
      class="w-1 rounded-sm"
      :class="[
        bar <= level ? 'bg-n-slate-11' : 'bg-n-slate-5',
        bar === 1 ? 'h-1' : bar === 2 ? 'h-2' : 'h-3',
      ]"
    />
  </span>
</template>
