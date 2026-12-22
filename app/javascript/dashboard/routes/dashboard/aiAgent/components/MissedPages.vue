<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { SECTION_ROUTES } from '../constants/drafting';
import { navEntryFor } from '../constants/navigation';

// The pages a build couldn't draft, so a partly finished setup doesn't look complete.
const props = defineProps({
  sections: { type: Array, required: true },
});
const { t } = useI18n();

// Name and tone sit on the same page as the persona, so a page can come up twice.
const pages = computed(() => [
  ...new Set(props.sections.map(section => SECTION_ROUTES[section])),
]);
</script>

<template>
  <div role="status" class="flex flex-col gap-1" data-test="missed">
    <p class="flex gap-2 m-0 text-body-main text-n-slate-12 text-pretty">
      <span
        class="i-lucide-triangle-alert size-4 mt-0.5 shrink-0 text-n-amber-11"
        aria-hidden="true"
      />
      {{ t('AI_AGENT.REVIEW.MISSED') }}
    </p>
    <ul class="flex flex-wrap gap-x-4 gap-y-1 ps-6 p-0 m-0 list-none">
      <li v-for="page in pages" :key="page">
        <router-link
          :to="{ name: page }"
          class="text-body-main text-n-teal-11 hover:underline"
        >
          {{ t(`AI_AGENT.NAV.${navEntryFor(page).key}`) }}
        </router-link>
      </li>
    </ul>
  </div>
</template>
