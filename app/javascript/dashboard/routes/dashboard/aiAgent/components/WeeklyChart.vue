<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

const props = defineProps({
  // Oldest first: { start: 'YYYY-MM-DD', conversations, solved_by_magpie }.
  weeks: { type: Array, required: true },
});

const { t, locale } = useI18n();

// SVG units. The chart scales to its box; these only set the proportions.
const WIDTH = 640;
const HEIGHT = 220;
const LEFT = 40;
const TOP = 12;
const BOTTOM = 28;
const PLOT_HEIGHT = HEIGHT - TOP - BOTTOM;
const GAP = 2;

const shareOf = week =>
  week.conversations ? week.solved_by_magpie / week.conversations : 0;
const dayLabel = start =>
  new Intl.DateTimeFormat(locale.value, {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${start}T00:00:00Z`));

const slot = computed(() => (WIDTH - LEFT) / Math.max(props.weeks.length, 1));
const barWidth = computed(() => Math.min(40, slot.value * 0.6));

const bars = computed(() =>
  props.weeks.map((week, index) => {
    const share = shareOf(week);
    const solvedHeight = share * PLOT_HEIGHT;
    const x = LEFT + index * slot.value + (slot.value - barWidth.value) / 2;
    const percent = Math.round(share * 100);
    return {
      key: week.start,
      x,
      label: dayLabel(week.start),
      empty: week.conversations === 0,
      solved: { y: TOP + PLOT_HEIGHT - solvedHeight, height: solvedHeight },
      people: { y: TOP, height: Math.max(PLOT_HEIGHT - solvedHeight - GAP, 0) },
      title: week.conversations
        ? t('AI_AGENT.PERFORMANCE.CHART.BAR', {
            week: dayLabel(week.start),
            percent,
            solved: week.solved_by_magpie,
            total: week.conversations,
          })
        : t('AI_AGENT.PERFORMANCE.CHART.BAR_EMPTY', {
            week: dayLabel(week.start),
          }),
      summary: week.conversations
        ? `${dayLabel(week.start)}: ${percent}%`
        : `${dayLabel(week.start)}: ${t('AI_AGENT.PERFORMANCE.CHART.NO_CHATS')}`,
    };
  })
);

const description = computed(() =>
  t('AI_AGENT.PERFORMANCE.CHART.DESCRIPTION', {
    weeks: bars.value.map(bar => bar.summary).join(', '),
  })
);

const ticks = [
  { label: '50%', y: TOP + PLOT_HEIGHT / 2 },
  { label: '100%', y: TOP },
];
</script>

<template>
  <figure class="flex flex-col gap-3">
    <figcaption
      class="flex flex-wrap items-center gap-4 text-label-small text-n-slate-11 text-pretty"
    >
      <span class="flex items-center gap-1.5">
        <span class="size-2.5 rounded-sm bg-n-teal-9" aria-hidden="true" />
        {{ t('AI_AGENT.PERFORMANCE.CHART.SOLVED') }}
      </span>
      <span class="flex items-center gap-1.5">
        <span class="size-2.5 rounded-sm bg-n-teal-5" aria-hidden="true" />
        {{ t('AI_AGENT.PERFORMANCE.CHART.PEOPLE') }}
      </span>
    </figcaption>
    <svg
      :viewBox="`0 0 ${WIDTH} ${HEIGHT}`"
      role="img"
      :aria-label="description"
      class="w-full h-auto"
    >
      <g v-for="tick in ticks" :key="tick.label">
        <line
          :x1="LEFT"
          :x2="WIDTH"
          :y1="tick.y"
          :y2="tick.y"
          class="stroke-n-weak"
          stroke-width="1"
        />
        <text
          :x="LEFT - 8"
          :y="tick.y + 4"
          text-anchor="end"
          class="fill-n-slate-10 text-[11px]"
        >
          {{ tick.label }}
        </text>
      </g>
      <line
        :x1="LEFT"
        :x2="WIDTH"
        :y1="TOP + PLOT_HEIGHT"
        :y2="TOP + PLOT_HEIGHT"
        class="stroke-n-strong"
        stroke-width="1"
      />
      <g v-for="bar in bars" :key="bar.key">
        <title>{{ bar.title }}</title>
        <template v-if="!bar.empty">
          <rect
            :x="bar.x"
            :y="bar.people.y"
            :width="barWidth"
            :height="bar.people.height"
            rx="4"
            class="fill-n-teal-5"
          />
          <rect
            :x="bar.x"
            :y="bar.solved.y"
            :width="barWidth"
            :height="bar.solved.height"
            class="fill-n-teal-9"
          />
        </template>
        <text
          :x="bar.x + barWidth / 2"
          :y="HEIGHT - 8"
          text-anchor="middle"
          class="fill-n-slate-11 text-[11px]"
        >
          {{ bar.label }}
        </text>
      </g>
    </svg>
  </figure>
</template>
