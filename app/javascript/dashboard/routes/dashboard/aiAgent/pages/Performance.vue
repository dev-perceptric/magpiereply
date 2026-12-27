<script setup>
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import aiAgentAPI from 'dashboard/api/aiAgent';
import Spinner from 'dashboard/components-next/spinner/Spinner.vue';
import WeeklyChart from '../components/WeeklyChart.vue';
import UsageSummary from '../components/UsageSummary.vue';
import AgentPageHeader from '../components/AgentPageHeader.vue';
import HandoffReasons from '../components/HandoffReasons.vue';
import MenuSelect from '../components/MenuSelect.vue';
import ReportNumbers from '../components/ReportNumbers.vue';
import ReportRatings from '../components/ReportRatings.vue';
import SectionTitle from '../components/SectionTitle.vue';
import SectionBranch from '../components/SectionBranch.vue';
import { REPORT_DAYS } from '../constants/report';

const DEFAULT_DAYS = '30';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();

const report = ref(null);
const weeks = ref(null);
const summary = ref(null);
const error = ref('');

const days = computed(() =>
  REPORT_DAYS.includes(route.query.days) ? route.query.days : DEFAULT_DAYS
);
const dayOptions = computed(() =>
  REPORT_DAYS.map(value => ({
    value,
    label: t(`AI_AGENT.SESSIONS.RANGE.${value}`),
  }))
);
const pickDays = value =>
  router.replace({ query: { ...route.query, days: value } });

const showError = failure => {
  error.value =
    failure?.response?.data?.error || t('AI_AGENT.PERFORMANCE.ERROR');
};

// The chart and the spending bar have their own periods, so they load once.
const loadRest = async () => {
  try {
    const [overview, usage] = await Promise.all([
      aiAgentAPI.overview(),
      aiAgentAPI.summary(),
    ]);
    weeks.value = overview.data.weeks;
    summary.value = usage.data;
  } catch (failure) {
    showError(failure);
  }
};
const loadReport = async period => {
  error.value = '';
  try {
    const { data } = await aiAgentAPI.report(period);
    // Someone may have picked another period meanwhile.
    if (period === days.value) report.value = data;
  } catch (failure) {
    if (period === days.value) showError(failure);
  }
};

watch(days, loadReport, { immediate: true });
loadRest();
</script>

<template>
  <div class="flex flex-col gap-8 max-w-4xl">
    <AgentPageHeader :title="t('AI_AGENT.PERFORMANCE.TITLE')" />
    <p
      v-if="error"
      role="alert"
      class="mb-0 text-body-main text-n-ruby-11 text-pretty"
    >
      {{ error }}
    </p>
    <div v-else-if="!weeks || !report" class="flex justify-center py-20">
      <Spinner />
    </div>
    <template v-else>
      <section class="flex flex-col gap-3">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <SectionTitle
            icon="i-lucide-gauge"
            :title="t('AI_AGENT.PERFORMANCE.NUMBERS.TITLE')"
          />
          <MenuSelect
            :model-value="days"
            :options="dayOptions"
            :aria-label="t('AI_AGENT.PERFORMANCE.PERIOD')"
            data-test="report-days"
            @update:model-value="pickDays"
          />
        </div>
        <ReportNumbers :chats="report.chats" :days="days" />
      </section>
      <HandoffReasons :reasons="report.reasons" :days="days" />
      <ReportRatings :ratings="report.ratings" :days="days" />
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
