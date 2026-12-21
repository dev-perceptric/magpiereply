<script setup>
import { computed } from 'vue';

const props = defineProps({
  app: { type: String, required: true },
  size: {
    type: String,
    default: 'md',
    validator: value => ['sm', 'md', 'lg'].includes(value),
  },
  // Shown when there is no brand mark for the app.
  fallbackIcon: { type: String, default: 'i-lucide-plug' },
});

// The brand mark for an app Magpie connects to. Names come from the
// provider keys the agent uses, such as stripe or google_drive.
const LOGOS = [
  'stripe',
  'hubspot',
  'shopify',
  'linear',
  'zendesk',
  'notion',
  'intercom',
  'google_drive',
  'confluence',
];

const SIZES = { sm: 'size-5', md: 'size-8', lg: 'size-10' };

const src = computed(() =>
  LOGOS.includes(props.app)
    ? `/dashboard/images/ai-agent/apps/${props.app}.svg`
    : ''
);
</script>

<template>
  <img
    v-if="src"
    :src="src"
    alt=""
    aria-hidden="true"
    :data-logo="app"
    class="shrink-0 rounded-lg"
    :class="SIZES[size]"
  />
  <span
    v-else
    aria-hidden="true"
    class="grid place-content-center shrink-0 rounded-lg bg-n-alpha-2 text-n-slate-11"
    :class="SIZES[size]"
  >
    <span :class="fallbackIcon" class="size-1/2" />
  </span>
</template>
