<script setup>
import { onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import Spinner from 'dashboard/components-next/spinner/Spinner.vue';
import WeeklyChart from '../components/WeeklyChart.vue';
import UsageSummary from '../components/UsageSummary.vue';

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
    <header class="flex flex-col gap-1">
      <h1 class="text-heading-1 text-n-slate-12">
        {{ t('AI_AGENT.PERFORMANCE.TITLE') }}
      </h1>
      <p class="text-body-para text-n-slate-11">
        {{ t('AI_AGENT.PERFORMANCE.DESCRIPTION') }}
      </p>
    </header>
    <p v-if="error" role="alert" class="text-body-main text-n-ruby-11">
      {{ error }}
    </p>
    <div v-else-if="!weeks" class="flex justify-center py-20">
      <Spinner />
    </div>
    <template v-else>
      <section class="flex flex-col gap-3" aria-labelledby="weekly-title">
        <h2 id="weekly-title" class="text-heading-2 text-n-slate-12">
          {{ t('AI_AGENT.PERFORMANCE.CHART.TITLE') }}
        </h2>
        <WeeklyChart :weeks="weeks" />
      </section>
      <UsageSummary :summary="summary" />
    </template>
  </div>
</template>
