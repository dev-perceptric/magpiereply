<script setup>
import { useI18n } from 'vue-i18n';

defineProps({
  // { kind, title, detail, link } from the overview.
  needs: { type: Array, required: true },
});

const { t } = useI18n();

const ROUTES = {
  knowledge: 'ai_agent_knowledge',
  tests: 'ai_agent_tests',
  behavior: 'ai_agent_behavior',
};
const ICONS = {
  source_failed: 'i-lucide-file-warning text-n-ruby-11',
  app_failed: 'i-lucide-plug-zap text-n-ruby-11',
  test_failing: 'i-lucide-flask-conical-off text-n-ruby-11',
  unpublished: 'i-lucide-pencil-line text-n-blue-11',
};
</script>

<template>
  <section class="flex flex-col gap-3" aria-labelledby="needs-title">
    <h2 id="needs-title" class="text-heading-2 text-n-slate-12">
      {{ t('AI_AGENT.OVERVIEW.NEEDS.TITLE') }}
    </h2>
    <p v-if="!needs.length" class="text-body-main text-n-slate-11">
      {{ t('AI_AGENT.OVERVIEW.NEEDS.NONE') }}
    </p>
    <ul
      v-else
      class="reset-base list-none flex flex-col rounded-md outline outline-1 outline-n-weak divide-y divide-n-weak"
    >
      <li v-for="need in needs" :key="`${need.kind}-${need.title}`">
        <router-link
          :to="{ name: ROUTES[need.link] }"
          class="flex items-start gap-3 px-4 py-3 hover:bg-n-alpha-1 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-n-brand"
        >
          <span
            :class="ICONS[need.kind]"
            class="size-4 mt-0.5 shrink-0"
            aria-hidden="true"
          />
          <span class="flex flex-col flex-1 gap-0.5 min-w-0">
            <span class="text-body-main font-medium text-n-slate-12">{{
              need.title
            }}</span>
            <span class="text-body-main text-n-slate-11">{{
              need.detail
            }}</span>
          </span>
          <span
            class="i-lucide-chevron-right size-4 mt-0.5 text-n-slate-10"
            aria-hidden="true"
          />
        </router-link>
      </li>
    </ul>
  </section>
</template>
