<script setup>
import { useI18n } from 'vue-i18n';
import SectionTitle from './SectionTitle.vue';
import SectionBranch from './SectionBranch.vue';

defineProps({
  // { kind, title, detail, link } from the overview.
  needs: { type: Array, required: true },
});

const { t } = useI18n();

const ROUTES = {
  knowledge: 'ai_agent_content',
  tests: 'ai_agent_tests',
  train: 'ai_agent_guidance',
  answers: 'ai_agent_answers',
};
const pageOf = need =>
  need.kind === 'app_failed' ? 'ai_agent_connectors' : ROUTES[need.link];
const ICONS = {
  question_open: 'i-lucide-message-circle-question text-n-amber-11',
  source_failed: 'i-lucide-file-warning text-n-ruby-11',
  app_failed: 'i-lucide-plug-zap text-n-ruby-11',
  test_failing: 'i-lucide-flask-conical-off text-n-ruby-11',
  unpublished: 'i-lucide-pencil-line text-n-teal-11',
};
</script>

<template>
  <section
    v-if="needs.length"
    class="flex flex-col gap-3"
    aria-labelledby="needs-title"
  >
    <SectionTitle
      id="needs-title"
      icon="i-lucide-bell"
      :title="t('AI_AGENT.OVERVIEW.NEEDS.TITLE')"
    />
    <SectionBranch>
      <ul
        class="reset-base list-none flex flex-col rounded-md outline outline-1 outline-n-weak divide-y divide-n-weak"
      >
        <li v-for="need in needs" :key="`${need.kind}-${need.title}`">
          <router-link
            :to="{ name: pageOf(need) }"
            class="flex items-start gap-3 px-4 py-3 hover:bg-n-alpha-1 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-n-teal-9"
          >
            <span
              :class="ICONS[need.kind]"
              class="size-4 mt-0.5 shrink-0"
              aria-hidden="true"
            />
            <span class="flex flex-col flex-1 gap-0.5 min-w-0">
              <span
                class="text-body-main font-medium text-n-slate-12 text-pretty"
                >{{ need.title }}</span
              >
              <span class="text-body-main text-n-slate-11 text-pretty">{{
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
    </SectionBranch>
  </section>
</template>
