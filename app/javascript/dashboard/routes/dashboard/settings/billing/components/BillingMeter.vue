<script setup>
import { computed } from 'vue';
const props = defineProps({
  title: {
    type: String,
    required: true,
  },
  consumed: {
    type: Number,
    required: true,
  },
  // Missing when there's no limit.
  totalCount: {
    type: Number,
    default: null,
  },
});

// Usage can pass the limit by a few, so the bar stops at full.
const percent = computed(() =>
  Math.min(100, Math.round((props.consumed / props.totalCount) * 100))
);

const usage = computed(() => {
  const consumed = props.consumed.toLocaleString();
  if (props.totalCount === null) return consumed;
  return `${consumed} / ${props.totalCount.toLocaleString()}`;
});

const colorClass = computed(() => {
  if (percent.value < 50) {
    return 'bg-n-teal-10';
  }
  if (percent.value < 80) {
    return 'bg-n-amber-10';
  }
  return 'bg-n-ruby-10';
});
</script>

<template>
  <div
    class="flex gap-5 items-center justify-between text-xs uppercase text-n-slate-10"
  >
    <div class="font-medium tracking-wider">
      {{ title }}
    </div>
    <div class="tabular-nums">
      {{ usage }}
    </div>
  </div>
  <div
    v-if="totalCount !== null"
    class="rounded-full overflow-hidden h-2 w-full bg-n-slate-4 mt-2"
  >
    <div class="h-2" :class="colorClass" :style="{ width: `${percent}%` }" />
  </div>
</template>
