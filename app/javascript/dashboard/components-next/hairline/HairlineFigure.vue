<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';

// One of the line drawings in ./figures. It moves on its own and follows the pointer; with reduced motion on it
// holds still. It's decoration, so whatever it shows is also said in words beside it.
const props = defineProps({
  name: { type: String, required: true },
  // Both scales hold the brand green. The AI Agent area uses teal.
  tone: {
    type: String,
    default: 'blue',
    validator: value => ['blue', 'teal'].includes(value),
  },
  // Where the drawing should stay, as [x, y] in its 400 × 320 box: the gate stays open at [300, 190].
  hold: { type: Array, default: null },
  // Moves through its stops one time and rests, for pages people come back to all day.
  once: { type: Boolean, default: false },
});

const TONES = {
  blue: '[--hairline-hi:rgb(var(--blue-9))] [--hairline-edge:rgb(var(--blue-12))] [--hairline-mid:rgb(var(--blue-8))] [--hairline-lo:rgb(var(--blue-6))]',
  teal: '[--hairline-hi:rgb(var(--teal-9))] [--hairline-edge:rgb(var(--teal-12))] [--hairline-mid:rgb(var(--teal-8))] [--hairline-lo:rgb(var(--teal-6))]',
};

const box = ref(null);
let engine = null;
let drawing = null;
let tour = null;
let isGone = false;

const move = () => {
  tour?.stop();
  const stops = props.hold ? [props.hold] : engine.FIGURES[props.name].tour;
  tour = engine.HL.tour(box.value, stops, index => {
    if (props.once && index === stops.length - 1) tour.stop();
  });
};

// The engine is about 1,000 lines, so it loads only when a drawing is on screen.
onMounted(async () => {
  const [{ default: HL }, { FIGURES }] = await Promise.all([
    import('./figures/hairline'),
    import('./figures'),
  ]);
  if (isGone) return;
  engine = { HL, FIGURES };
  HL.inject(document);
  const svg = HL.mk(
    'svg',
    { viewBox: '0 0 400 320', focusable: 'false' },
    box.value
  );
  const figure = FIGURES[props.name];
  drawing = figure.mount({ stage: box.value, svg }, figure.value);
  move();
});

watch(
  () => props.hold,
  () => engine && move()
);

onBeforeUnmount(() => {
  isGone = true;
  tour?.stop();
  drawing?.destroy();
});
</script>

<template>
  <div
    ref="box"
    data-hairline
    aria-hidden="true"
    class="w-full max-w-md aspect-[5/4] [--hairline-stroke:1.15] [--hairline-plate:rgb(var(--solid-1))]"
    :class="TONES[tone]"
  />
</template>
