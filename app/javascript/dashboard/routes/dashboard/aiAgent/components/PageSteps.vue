<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { PAGE_ORDER } from '../constants/navigation';

const props = defineProps({
  pages: { type: Array, default: () => PAGE_ORDER },
});

const { t } = useI18n();
const route = useRoute();

// Back and Next follow the menu order, so a team can walk through setup page by page.
const index = computed(() =>
  props.pages.findIndex(page => page.name === route?.name)
);
const previous = computed(() =>
  index.value > 0 ? props.pages[index.value - 1] : null
);
const next = computed(() =>
  index.value >= 0 ? (props.pages[index.value + 1] ?? null) : null
);

const STEP_CLASSES =
  'group flex items-center gap-2 px-2 py-1.5 -mx-2 rounded-md text-body-main text-n-slate-10 transition-[background-color,color,transform] duration-150 hover:bg-n-alpha-1 hover:text-n-slate-12 active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-n-teal-9';
</script>

<template>
  <nav
    v-if="previous || next"
    :aria-label="t('AI_AGENT.HEADER.PAGES')"
    class="flex flex-wrap gap-3 mt-20 max-w-3xl"
  >
    <router-link
      v-if="previous"
      :to="{ name: previous.name }"
      :class="STEP_CLASSES"
    >
      <span
        class="i-lucide-arrow-left size-4 transition-transform duration-150 group-hover:-translate-x-0.5"
        aria-hidden="true"
      />
      <span :class="previous.icon" class="size-4" aria-hidden="true" />
      {{
        t('AI_AGENT.HEADER.PREVIOUS', {
          page: t(`AI_AGENT.NAV.${previous.key}`),
        })
      }}
    </router-link>
    <router-link
      v-if="next"
      :to="{ name: next.name }"
      :class="STEP_CLASSES"
      class="ms-auto"
    >
      <span :class="next.icon" class="size-4" aria-hidden="true" />
      {{ t('AI_AGENT.HEADER.NEXT', { page: t(`AI_AGENT.NAV.${next.key}`) }) }}
      <span
        class="i-lucide-arrow-right size-4 transition-transform duration-150 group-hover:translate-x-0.5"
        aria-hidden="true"
      />
    </router-link>
  </nav>
</template>
