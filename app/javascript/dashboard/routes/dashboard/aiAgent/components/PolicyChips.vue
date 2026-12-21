<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

const props = defineProps({
  // A guidance item; fields saved before policies existed may be missing.
  item: { type: Object, required: true },
});
const { t } = useI18n();

// Medium is the default weight, so only Low and High are worth a word.
const DEFAULT_WEIGHT = 'medium';

// Plain words in one line, such as "High priority · 1 observation", so nobody has to
// guess what an icon means.
const parts = computed(() => {
  const { item } = props;
  const weight = item.weight ?? DEFAULT_WEIGHT;
  const counts = [
    ['AI_AGENT.GUIDANCE.CHIPS.LINKS', item.links?.length ?? 0],
    ['AI_AGENT.GUIDANCE.CHIPS.OBSERVATIONS', item.observation_ids?.length ?? 0],
    [
      'AI_AGENT.GUIDANCE.CHIPS.SAVED_REPLIES',
      item.saved_reply_ids?.length ?? 0,
    ],
  ];
  return [
    weight !== DEFAULT_WEIGHT &&
      t('AI_AGENT.GUIDANCE.CHIPS.PRIORITY', {
        weight: t(`AI_AGENT.GUIDANCE.EDITOR.WEIGHTS.${weight.toUpperCase()}`),
      }),
    ...counts.map(([key, count]) => count > 0 && t(key, count)),
    item.raise_effort && t('AI_AGENT.GUIDANCE.CHIPS.RAISE_EFFORT'),
    item.review_tools && t('AI_AGENT.GUIDANCE.CHIPS.REVIEW_TOOLS'),
  ].filter(Boolean);
});
const labels = computed(() => props.item.labels ?? []);
</script>

<template>
  <div
    v-if="parts.length || labels.length"
    class="flex flex-wrap items-center gap-x-2 gap-y-1 text-label-small text-n-slate-10 text-pretty"
  >
    <span v-if="parts.length">{{ parts.join(' · ') }}</span>
    <span
      v-for="label in labels"
      :key="label"
      class="px-1.5 rounded-md bg-n-alpha-2 text-n-slate-11"
    >
      {{ label }}
    </span>
  </div>
</template>
