<script setup>
import { onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import Spinner from 'dashboard/components-next/spinner/Spinner.vue';
import WeeklyChart from '../components/WeeklyChart.vue';
import UsageSummary from '../components/UsageSummary.vue';
import AgentPageHeader from '../components/AgentPageHeader.vue';
import SectionTitle from '../components/SectionTitle.vue';
import SectionBranch from '../components/SectionBranch.vue';

const { t } = useI18n();

const weeks = ref(null);
const summary = ref(null);
const error = ref('');

onMounted(async () => {
  try {
    const [overview, usage] = await Promise.all([
      aiAgentAPI.overview(),
      aiAgentAPI.summary(),
    ]);
    weeks.value = overview.data.weeks;
    summary.value = usage.data;
  } catch (failure) {
    error.value =
      failure?.response?.data?.error || t('AI_AGENT.PERFORMANCE.ERROR');
  }
});
</script>

<template>
  <div class="flex flex-col gap-8 max-w-3xl">
    <AgentPageHeader :title="t('AI_AGENT.PERFORMANCE.TITLE')" />
    <p
      v-if="error"
      role="alert"
      class="text-body-main text-n-ruby-11 text-pretty"
    >
      {{ error }}
    </p>
    <div v-else-if="!weeks" class="flex justify-center py-20">
      <Spinner />
    </div>
    <template v-else>
      <section class="flex flex-col gap-3" aria-labelledby="weekly-title">
        <SectionTitle
          id="weekly-title"
          icon="i-lucide-chart-column"
          :title="t('AI_AGENT.PERFORMANCE.CHART.TITLE')"
        />
        <SectionBranch>
          <WeeklyChart :weeks="weeks" />
        </SectionBranch>
      </section>
      <UsageSummary :summary="summary" />
    </template>
  </div>
</template>
