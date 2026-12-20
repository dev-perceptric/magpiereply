<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import LevelMeter from './LevelMeter.vue';

const props = defineProps({
  // A guidance item; fields saved before policies existed may be missing.
  item: { type: Object, required: true },
});
const { t } = useI18n();

const BARS = { low: 1, medium: 2, high: 3 };
const weight = computed(() => props.item.weight ?? 'medium');
const lit = computed(() => BARS[weight.value] ?? 2);
const weightLabel = computed(() =>
  t('AI_AGENT.GUIDANCE.CHIPS.WEIGHT', {
    weight: t(`AI_AGENT.GUIDANCE.EDITOR.WEIGHTS.${weight.value.toUpperCase()}`),
  })
);

const counts = computed(() => [
  {
    key: 'links',
    icon: 'i-lucide-link-2',
    count: props.item.links?.length ?? 0,
    label: 'AI_AGENT.GUIDANCE.CHIPS.LINKS',
  },
  {
    key: 'observations',
    icon: 'i-lucide-eye',
    count: props.item.observation_ids?.length ?? 0,
    label: 'AI_AGENT.GUIDANCE.CHIPS.OBSERVATIONS',
  },
  {
    key: 'saved-replies',
    icon: 'i-lucide-quote',
    count: props.item.saved_reply_ids?.length ?? 0,
    label: 'AI_AGENT.GUIDANCE.CHIPS.SAVED_REPLIES',
  },
]);
</script>

<template>
  <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
    <LevelMeter :level="lit" :label="weightLabel" />
    <template v-for="chip in counts" :key="chip.key">
      <span
        v-if="chip.count > 0"
        class="flex items-center gap-1 text-label-small text-n-slate-11"
        :title="t(chip.label, chip.count)"
      >
        <span class="size-3" :class="chip.icon" aria-hidden="true" />
        {{ chip.count }}
      </span>
    </template>
    <span
      v-if="item.raise_effort"
      class="flex items-center gap-1 text-label-small text-n-slate-11"
      :title="t('AI_AGENT.GUIDANCE.CHIPS.RAISE_EFFORT')"
    >
      <span class="size-3 i-lucide-gauge" aria-hidden="true" />
    </span>
    <span
      v-if="item.review_tools"
      class="flex items-center gap-1 text-label-small text-n-slate-11"
      :title="t('AI_AGENT.GUIDANCE.CHIPS.REVIEW_TOOLS')"
    >
      <span class="size-3 i-lucide-shield-check" aria-hidden="true" />
    </span>
    <span
      v-for="label in item.labels ?? []"
      :key="label"
      class="flex items-center gap-1 px-1.5 rounded-md bg-n-alpha-2 text-label-small text-n-slate-11"
    >
      <span class="size-3 i-lucide-tag" aria-hidden="true" />
      {{ label }}
    </span>
  </div>
</template>
