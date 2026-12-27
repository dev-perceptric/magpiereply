<script setup>
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useAbortableRequest } from 'dashboard/composables/useAbortableRequest';
import aiAgentAPI from 'dashboard/api/aiAgent';
import MenuSelect from '../components/MenuSelect.vue';
import Spinner from 'dashboard/components-next/spinner/Spinner.vue';
import BaseTable from 'dashboard/components-next/table/BaseTable.vue';
import BaseTableRow from 'dashboard/components-next/table/BaseTableRow.vue';
import BaseTableCell from 'dashboard/components-next/table/BaseTableCell.vue';
import AgentPageHeader from '../components/AgentPageHeader.vue';
import UsageSummary from '../components/UsageSummary.vue';
import DailySpendChart from '../components/DailySpendChart.vue';
import CapsForm from '../components/CapsForm.vue';
import SectionTitle from '../components/SectionTitle.vue';

const DEFAULT_DAYS = '30';
const DAY_CHOICES = ['7', '30', '90'];

const { t, locale } = useI18n();
const { run } = useAbortableRequest();

// `days` follows the range switch; `loadedDays` is the range the shown data covers.
const days = ref(DEFAULT_DAYS);
const loadedDays = ref(DEFAULT_DAYS);
const spend = ref(null);
const loading = ref(true);
const rangeLoading = ref(false);
const error = ref('');

const money = value =>
  new Intl.NumberFormat(locale.value, {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  }).format(Number(value) || 0);

// Only the first load hides the page. Later loads keep the month bar and the
// limits form in place, so unsaved limit edits stay.
const load = async () => {
  error.value = '';
  rangeLoading.value = Boolean(spend.value);
  try {
    const response = await run(
      signal => aiAgentAPI.spend(Number(days.value), { signal }),
      { onAbort: null }
    );
    if (!response) return;
    spend.value = response.data;
    loadedDays.value = days.value;
  } catch {
    error.value = t('AI_AGENT.SPEND.ERROR');
    days.value = loadedDays.value;
  }
  loading.value = false;
  rangeLoading.value = false;
};

const changeDays = value => {
  days.value = value;
  load();
};

const rangeOptions = computed(() =>
  DAY_CHOICES.map(choice => ({
    value: choice,
    label: t(`AI_AGENT.SPEND.RANGE.${choice}`),
  }))
);

const rangeTotal = computed(() =>
  money(
    (spend.value?.days || []).reduce(
      (sum, day) => sum + (Number(day.cost_usd) || 0),
      0
    )
  )
);

// month.cost_usd is what the monthly limit counts. It also holds small setup
// checks, so whatever the named parts leave over is shown as Other.
const monthParts = computed(() => {
  const month = spend.value.month;
  const named = [
    ['turns', month.turns_usd],
    ['tests', month.tests_usd],
    ['preview', month.preview_usd],
    ['drafting', month.drafting_usd],
    ['helpers', month.helpers_usd],
  ];
  const namedTotal = named.reduce((sum, [, cost]) => sum + Number(cost), 0);
  const other = Math.max(0, Number(month.cost_usd) - namedTotal);
  return [...named, ['other', other]].map(([key, cost]) => ({
    key,
    label: t(`AI_AGENT.SPEND.MONTH.${key.toUpperCase()}`),
    cost: money(cost),
  }));
});

const rangeOther = computed(() => {
  const { other } = spend.value;
  return [
    ['tests', other.tests_usd],
    ['preview', other.preview_usd],
    ['drafting', other.drafting_usd],
    ['helpers', other.helpers_usd],
  ].map(([key, cost]) => ({
    key,
    label: t(`AI_AGENT.SPEND.RANGE_OTHER.${key.toUpperCase()}`),
    cost: money(cost),
  }));
});

const topHeaders = computed(() =>
  ['CONVERSATION', 'TURNS', 'COST'].map(key =>
    t(`AI_AGENT.SPEND.TOP.COLUMNS.${key}`)
  )
);

onMounted(load);
</script>

<template>
  <div class="flex flex-col gap-6 max-w-4xl">
    <AgentPageHeader :title="t('AI_AGENT.SPEND.TITLE')" />
    <p
      v-if="error"
      role="alert"
      class="text-body-main text-n-ruby-11 text-pretty"
    >
      {{ error }}
    </p>
    <div v-if="loading" class="flex justify-center py-20">
      <Spinner />
    </div>
    <template v-else-if="spend">
      <UsageSummary :summary="spend" :show-activity="false">
        <p class="mb-0 text-body-main text-n-slate-11 text-pretty">
          {{
            spend.month.plan_budget_usd
              ? t('AI_AGENT.SPEND.MONTH.PLAN_HINT')
              : t('AI_AGENT.SPEND.MONTH.HINT')
          }}
        </p>
        <dl class="grid mb-0 sm:grid-cols-2 sm:gap-x-8">
          <div
            v-for="part in monthParts"
            :key="part.key"
            :data-test="`month-${part.key}`"
            class="flex items-baseline justify-between gap-3 py-2 border-b border-n-weak"
          >
            <dt class="text-body-main text-n-slate-11 text-pretty">
              {{ part.label }}
            </dt>
            <dd
              class="mb-0 text-body-main font-medium text-n-slate-12 tabular-nums text-pretty"
            >
              {{ part.cost }}
            </dd>
          </div>
        </dl>
      </UsageSummary>

      <section
        class="flex flex-col gap-4 p-4 outline outline-1 -outline-offset-1 outline-n-weak rounded-xl"
      >
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex flex-col gap-1">
            <SectionTitle
              icon="i-lucide-calendar-range"
              :title="t('AI_AGENT.SPEND.RANGE.TITLE', { days: loadedDays })"
            />
            <span class="text-body-main text-n-slate-11 text-pretty">
              {{
                t('AI_AGENT.SPEND.RANGE_TOTAL', {
                  total: rangeTotal,
                  days: loadedDays,
                })
              }}
            </span>
          </div>
          <MenuSelect
            :model-value="days"
            :options="rangeOptions"
            :aria-label="t('AI_AGENT.SPEND.RANGE.LABEL')"
            data-test="spend-range"
            @update:model-value="changeDays"
          />
        </div>
        <div
          v-if="rangeLoading"
          class="flex justify-center py-20"
          data-test="range-loading"
        >
          <Spinner />
        </div>
        <template v-else>
          <DailySpendChart
            :days="spend.days"
            :total="rangeTotal"
            :format-money="money"
          />
          <div class="grid gap-6 sm:grid-cols-2">
            <div class="flex flex-col gap-2" data-test="channels">
              <h3
                class="mb-0 text-body-main font-medium text-n-slate-12 text-pretty"
              >
                {{ t('AI_AGENT.SPEND.CHANNELS.TITLE') }}
              </h3>
              <p
                v-if="!spend.channels.length"
                class="mb-0 text-body-main text-n-slate-11 text-pretty"
              >
                {{ t('AI_AGENT.SPEND.CHANNELS.EMPTY') }}
              </p>
              <dl v-else class="mb-0">
                <div
                  v-for="row in spend.channels"
                  :key="row.channel"
                  class="flex items-baseline justify-between gap-3 py-2 border-b border-n-weak"
                >
                  <dt class="text-body-main text-n-slate-11 text-pretty">
                    {{ t(`AI_AGENT.SPEND.CHANNELS.${row.channel}`) }}
                  </dt>
                  <dd
                    class="mb-0 text-body-main font-medium text-n-slate-12 tabular-nums text-pretty"
                  >
                    {{ money(row.cost_usd) }}
                  </dd>
                </div>
              </dl>
            </div>
            <div class="flex flex-col gap-2" data-test="range-other">
              <h3
                class="mb-0 text-body-main font-medium text-n-slate-12 text-pretty"
              >
                {{ t('AI_AGENT.SPEND.RANGE_OTHER.TITLE') }}
              </h3>
              <dl class="mb-0">
                <div
                  v-for="part in rangeOther"
                  :key="part.key"
                  class="flex items-baseline justify-between gap-3 py-2 border-b border-n-weak"
                >
                  <dt class="text-body-main text-n-slate-11 text-pretty">
                    {{ part.label }}
                  </dt>
                  <dd
                    class="mb-0 text-body-main font-medium text-n-slate-12 tabular-nums text-pretty"
                  >
                    {{ part.cost }}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
          <div class="flex flex-col gap-2">
            <h3
              class="mb-0 text-body-main font-medium text-n-slate-12 text-pretty"
            >
              {{ t('AI_AGENT.SPEND.TOP.TITLE') }}
            </h3>
            <p
              v-if="!spend.top_conversations.length"
              class="mb-0 text-body-main text-n-slate-11 text-pretty"
            >
              {{ t('AI_AGENT.SPEND.TOP.EMPTY') }}
            </p>
            <BaseTable
              v-else
              :headers="topHeaders"
              :items="spend.top_conversations"
            >
              <template #row="{ items }">
                <BaseTableRow
                  v-for="row in items"
                  :key="row.conversation_id"
                  :item="row"
                  data-test="top-conversation"
                >
                  <BaseTableCell>
                    <router-link
                      :to="{
                        name: 'ai_agent_session',
                        params: { conversationId: row.conversation_id },
                      }"
                      class="text-n-teal-11 hover:underline"
                    >
                      {{
                        t('AI_AGENT.SPEND.TOP.CONVERSATION', {
                          id: row.conversation_id,
                        })
                      }}
                    </router-link>
                  </BaseTableCell>
                  <BaseTableCell>{{ row.turns }}</BaseTableCell>
                  <BaseTableCell align="end">
                    {{ money(row.cost_usd) }}
                  </BaseTableCell>
                </BaseTableRow>
              </template>
            </BaseTable>
          </div>
        </template>
      </section>

      <CapsForm
        :monthly-cap-usd="spend.month.cap_usd"
        :conversation-cap-usd="spend.conversation_cap_usd"
        :plan-budget-usd="spend.month.plan_budget_usd"
        @saved="load"
      />
    </template>
  </div>
</template>
