<script setup>
import { onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useEventListener, useMediaQuery } from '@vueuse/core';

// One question of a setup wizard: Back and the progress on top, the question and its answer on the left, and a
// picture that follows the answer on the right. Every wizard uses this page, so Back is always in the same place.
const props = defineProps({
  // The wizard's name, such as Set up Magpie.
  name: { type: String, required: true },
  title: { type: String, required: true },
  help: { type: String, default: '' },
  // Which question this is, from 1. Leave it out on the last screen.
  step: { type: Number, default: 0 },
  steps: { type: Number, default: 0 },
});
const emit = defineEmits(['back']);
const { t } = useI18n();

const root = ref(null);
const heading = ref(null);
// On a phone, opening the keyboard right away would hide the question.
const hasMouse = useMediaQuery('(pointer: fine)');

// Escape goes back too, unless something else is open or in use.
useEventListener(document, 'keydown', event => {
  if (event.key !== 'Escape' || event.defaultPrevented) return;
  const isOurs =
    event.target === document.body || root.value?.contains(event.target);
  if (isOurs && !document.querySelector('dialog[open]')) emit('back');
});

onMounted(() => {
  const field = root.value.querySelector('[data-wizard-body] input');
  const first = hasMouse.value && field?.type !== 'file' ? field : null;
  (first ?? heading.value).focus({ preventScroll: true });
});

const isReached = number => number <= props.step;
</script>

<template>
  <section ref="root" class="flex flex-col min-h-full bg-n-surface-1">
    <header class="flex items-center gap-3 px-4 py-2 shrink-0">
      <button
        type="button"
        :aria-label="t('AI_AGENT.SETUP_WIZARD.BACK')"
        class="grid rounded-full place-content-center size-11 text-n-slate-11 hover:bg-n-alpha-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-n-teal-9"
        @click="emit('back')"
      >
        <span
          class="i-lucide-chevron-left size-5 rtl:rotate-180"
          aria-hidden="true"
        />
      </button>
      <p class="flex-1 min-w-0 m-0 font-medium truncate text-n-slate-12">
        {{ name }}
      </p>
      <div v-if="steps" class="flex gap-1.5">
        <span class="sr-only">
          {{ t('AI_AGENT.SETUP_WIZARD.PROGRESS', { step, steps }) }}
        </span>
        <span
          v-for="number in steps"
          :key="number"
          aria-hidden="true"
          class="w-4 h-1 rounded-full sm:w-7"
          :class="isReached(number) ? 'bg-n-teal-9' : 'bg-n-slate-5'"
        />
      </div>
    </header>
    <div class="grid flex-1 gap-2 px-3 pb-3 lg:grid-cols-2">
      <div
        class="flex justify-center min-w-0 px-2 pt-6 pb-8 sm:px-8 lg:pt-16 lg:pb-12"
      >
        <div
          class="flex flex-col w-full max-w-lg min-w-0 motion-safe:animate-fade-in-up"
        >
          <h1
            ref="heading"
            tabindex="-1"
            class="m-0 text-3xl font-semibold leading-tight tracking-tight outline-none text-n-slate-12 text-balance"
          >
            {{ title }}
          </h1>
          <p
            v-if="help"
            class="mt-3 mb-0 text-base text-n-slate-11 text-pretty"
          >
            {{ help }}
          </p>
          <div
            v-if="$slots.default"
            data-wizard-body
            class="flex flex-col gap-5 mt-7"
          >
            <slot />
          </div>
          <div class="flex flex-wrap items-center mt-8 gap-x-5 gap-y-3">
            <slot name="actions" />
          </div>
        </div>
      </div>
      <div
        class="relative flex flex-col items-center justify-center gap-3 p-6 overflow-hidden rounded-xl bg-n-teal-2 lg:min-h-[28rem]"
      >
        <slot name="stage" />
      </div>
    </div>
  </section>
</template>
