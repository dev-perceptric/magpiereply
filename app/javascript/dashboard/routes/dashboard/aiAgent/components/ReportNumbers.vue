<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

// The numbers at the top of Performance, each against the period before. A click shows the chats behind it.
const props = defineProps({
  // { current, previous }, each with the counts from the report.
  chats: { type: Object, required: true },
  days: { type: String, required: true },
});

const { t, locale } = useI18n();
const NONE = '–';
const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const number = value => new Intl.NumberFormat(locale.value).format(value);
const percent = (part, whole) =>
  whole ? `${Math.round((part / whole) * 100)}%` : NONE;

const duration = seconds => {
  if (seconds === null) return NONE;
  const [size, unit] = [
    [DAY, 'day'],
    [HOUR, 'hour'],
    [MINUTE, 'minute'],
  ].find(([length]) => seconds >= length) ?? [1, 'second'];
  return new Intl.NumberFormat(locale.value, {
    style: 'unit',
    unit,
    unitDisplay: 'short',
    maximumFractionDigits: size === MINUTE || size === 1 ? 0 : 1,
  }).format(seconds / size);
};

// What each tile shows for one period. count is the number of chats behind a percentage.
const TILES = [
  { key: 'handled', group: 'handled', value: chats => number(chats.handled) },
  {
    key: 'solved',
    group: 'solved',
    value: chats => percent(chats.solved, chats.handled),
    count: chats => chats.solved,
  },
  {
    key: 'handed_off',
    group: 'handed_off',
    value: chats => percent(chats.handed_off, chats.handled),
    count: chats => chats.handed_off,
  },
  {
    key: 'reopened',
    group: 'reopened',
    value: chats => number(chats.reopened),
  },
  {
    key: 'stayed_solved',
    group: 'stayed_solved',
    value: chats => percent(chats.stayed_solved, chats.settled),
    count: chats => chats.stayed_solved,
  },
  {
    key: 'time_to_solve',
    group: 'solved',
    value: chats => duration(chats.seconds_to_solve),
  },
];

const tiles = computed(() =>
  TILES.map(({ key, group, value, count }) => ({
    key,
    label: t(`AI_AGENT.PERFORMANCE.NUMBERS.${key.toUpperCase()}`),
    value: value(props.chats.current),
    count: count ? number(count(props.chats.current)) : '',
    before: value(props.chats.previous),
    to: { name: 'ai_agent_sessions', query: { group, days: props.days } },
  }))
);
</script>

<template>
  <ul
    class="grid grid-cols-2 gap-3 p-0 m-0 list-none lg:grid-cols-3"
    data-test="report-numbers"
  >
    <li v-for="tile in tiles" :key="tile.key">
      <router-link
        :to="tile.to"
        :data-number="tile.key"
        class="flex flex-col h-full gap-1 p-4 transition-colors duration-150 rounded-xl outline outline-1 -outline-offset-1 outline-n-weak hover:bg-n-alpha-1 focus-visible:outline-n-teal-8"
      >
        <span class="text-body-main text-n-slate-11 text-pretty">
          {{ tile.label }}
        </span>
        <span class="flex items-baseline gap-2">
          <span class="text-2xl font-medium text-n-slate-12 tabular-nums">
            {{ tile.value }}
          </span>
          <span
            v-if="tile.count"
            class="text-body-main text-n-slate-11 tabular-nums"
          >
            {{ t('AI_AGENT.PERFORMANCE.CHATS', { count: tile.count }) }}
          </span>
        </span>
        <span class="text-label-small text-n-slate-10 tabular-nums">
          {{ t('AI_AGENT.PERFORMANCE.BEFORE', { value: tile.before }) }}
        </span>
      </router-link>
    </li>
  </ul>
</template>
