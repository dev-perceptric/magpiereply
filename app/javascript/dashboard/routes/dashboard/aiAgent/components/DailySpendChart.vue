<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

const props = defineProps({
  // Oldest first: { date: 'YYYY-MM-DD', cost_usd: '0.12345' }.
  days: { type: Array, required: true },
  // Already formatted, e.g. "$4.25".
  total: { type: String, required: true },
  formatMoney: { type: Function, required: true },
});

const { t, locale } = useI18n();

// SVG units. The chart scales to its box; these only set the proportions.
const WIDTH = 640;
const HEIGHT = 220;
const LEFT = 48;
const TOP = 12;
const BOTTOM = 28;
const PLOT_HEIGHT = HEIGHT - TOP - BOTTOM;
const MAX_BAR_WIDTH = 24;
const MIN_VISIBLE_HEIGHT = 1;
// About this many date labels fit under the chart without overlapping.
const MAX_DATE_LABELS = 8;

const dayLabel = date =>
  new Intl.DateTimeFormat(locale.value, {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00Z`));

const highest = computed(() =>
  Math.max(0, ...props.days.map(day => Number(day.cost_usd) || 0))
);
const slot = computed(() => (WIDTH - LEFT) / Math.max(props.days.length, 1));
const barWidth = computed(() => Math.min(MAX_BAR_WIDTH, slot.value * 0.7));
const labelEvery = computed(() =>
  Math.ceil(props.days.length / MAX_DATE_LABELS)
);

const bars = computed(() =>
  props.days.map((day, index) => {
    const cost = Number(day.cost_usd) || 0;
    const scaled = highest.value ? (cost / highest.value) * PLOT_HEIGHT : 0;
    const height = cost > 0 ? Math.max(scaled, MIN_VISIBLE_HEIGHT) : 0;
    return {
      key: day.date,
      x: LEFT + index * slot.value + (slot.value - barWidth.value) / 2,
      y: TOP + PLOT_HEIGHT - height,
      height,
      label: index % labelEvery.value === 0 ? dayLabel(day.date) : '',
      title: t('AI_AGENT.SPEND.CHART.BAR', {
        day: dayLabel(day.date),
        cost: props.formatMoney(cost),
      }),
    };
  })
);

const ticks = computed(() =>
  highest.value
    ? [
        {
          label: props.formatMoney(highest.value / 2),
          y: TOP + PLOT_HEIGHT / 2,
        },
        { label: props.formatMoney(highest.value), y: TOP },
      ]
    : []
);

const description = computed(() =>
  t('AI_AGENT.SPEND.CHART.DESCRIPTION', {
    days: props.days.length,
    total: props.total,
  })
);
</script>

<template>
  <svg
    :viewBox="`0 0 ${WIDTH} ${HEIGHT}`"
    role="img"
    :aria-label="description"
    class="w-full h-auto"
  >
    <g v-for="tick in ticks" :key="tick.y">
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
        class="fill-n-slate-10 text-[0.6875rem]"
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
    <g v-for="bar in bars" :key="bar.key" data-test="day-bar">
      <title>{{ bar.title }}</title>
      <rect
        :x="bar.x"
        :y="bar.y"
        :width="barWidth"
        :height="bar.height"
        rx="2"
        class="fill-n-teal-9"
      />
      <text
        v-if="bar.label"
        :x="bar.x + barWidth / 2"
        :y="HEIGHT - 8"
        text-anchor="middle"
        class="fill-n-slate-11 text-[0.6875rem]"
      >
        {{ bar.label }}
      </text>
    </g>
  </svg>
</template>
