<script setup>
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { useMapGetter, useStore } from 'dashboard/composables/store';
import { useAbortableRequest } from 'dashboard/composables/useAbortableRequest';
import { dynamicTime } from 'shared/helpers/timeHelper';
import aiAgentAPI from 'dashboard/api/aiAgent';
import Button from 'dashboard/components-next/button/Button.vue';
import EmptyStateLayout from 'dashboard/components-next/EmptyStateLayout.vue';
import Label from 'dashboard/components-next/label/Label.vue';
import Spinner from 'dashboard/components-next/spinner/Spinner.vue';
import BaseTable from 'dashboard/components-next/table/BaseTable.vue';
import BaseTableRow from 'dashboard/components-next/table/BaseTableRow.vue';
import BaseTableCell from 'dashboard/components-next/table/BaseTableCell.vue';
import AgentPageHeader from '../components/AgentPageHeader.vue';
import SessionFilters from '../components/SessionFilters.vue';
import { SESSION_OUTCOMES } from '../constants/turns';

const DEFAULT_DAYS = '30';
const DAY_CHOICES = ['7', '30', '90'];
const MS_PER_DAY = 24 * 60 * 60 * 1000;
const FILTER_KEYS = [
  'q',
  'channel',
  'label',
  'outcome',
  'handoff',
  'min_cost',
  // Set by a number on the Performance page.
  'group',
  'reason',
];

const { t, locale } = useI18n();
const route = useRoute();
const router = useRouter();
const store = useStore();
const { run } = useAbortableRequest();
const accountLabels = useMapGetter('labels/getLabels');

const sessions = ref([]);
const nextBefore = ref(null);
const loading = ref(true);
const loadingMore = ref(false);
const error = ref('');

const asText = value => (Array.isArray(value) ? value[0] : value) || '';

const filters = computed(() => ({
  ...Object.fromEntries(
    FILTER_KEYS.map(key => [key, asText(route.query[key])])
  ),
  days: DAY_CHOICES.includes(asText(route.query.days))
    ? asText(route.query.days)
    : DEFAULT_DAYS,
}));

const requestFilters = before => {
  const params = {};
  FILTER_KEYS.forEach(key => {
    if (filters.value[key] !== '') params[key] = filters.value[key];
  });
  const to = Date.now();
  params.to = new Date(to).toISOString();
  params.from = new Date(
    to - Number(filters.value.days) * MS_PER_DAY
  ).toISOString();
  if (before) params.before = before;
  return params;
};

const money = value =>
  new Intl.NumberFormat(locale.value, {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  }).format(Number(value) || 0);

const load = async ({ more = false } = {}) => {
  error.value = '';
  loading.value = !more;
  loadingMore.value = more;
  try {
    const response = await run(
      signal =>
        aiAgentAPI.sessions(requestFilters(more ? nextBefore.value : null), {
          signal,
        }),
      { onAbort: null }
    );
    if (!response) return;
    const { sessions: page, next_before: cursor } = response.data;
    sessions.value = more ? [...sessions.value, ...page] : page;
    nextBefore.value = cursor;
    loading.value = false;
    loadingMore.value = false;
  } catch {
    error.value = t('AI_AGENT.SESSIONS.ERROR');
    loading.value = false;
    loadingMore.value = false;
  }
};

// Filters live in the URL query, so a link reopens the same view.
const changeFilters = async change => {
  const query = { ...route.query, ...change };
  Object.keys(query).forEach(key => {
    if (query[key] === '' || query[key] == null) delete query[key];
  });
  await router.replace({ query });
  load();
};

const openSession = session =>
  router.push({
    name: 'ai_agent_session',
    params: { conversationId: session.conversation_id },
  });

const whenText = session =>
  dynamicTime(Math.floor(new Date(session.last_at).getTime() / 1000));

const headers = computed(() =>
  ['WHEN', 'CONVERSATION', 'CHANNEL', 'TURNS', 'LABELS', 'OUTCOME', 'COST'].map(
    key => t(`AI_AGENT.SESSIONS.COLUMNS.${key}`)
  )
);

onMounted(() => {
  store.dispatch('labels/get');
  load();
});
</script>

<template>
  <div class="flex flex-col gap-6 max-w-6xl">
    <AgentPageHeader :title="t('AI_AGENT.SESSIONS.TITLE')" />
    <SessionFilters
      :filters="filters"
      :labels="accountLabels || []"
      @change="changeFilters"
    />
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
    <EmptyStateLayout
      v-else-if="!sessions.length && !error"
      :title="t('AI_AGENT.SESSIONS.EMPTY_TITLE')"
      :subtitle="t('AI_AGENT.SESSIONS.EMPTY_BODY')"
      figure="bubbles"
      tone="teal"
    />
    <template v-else-if="sessions.length">
      <BaseTable :headers="headers" :items="sessions">
        <template #row="{ items }">
          <BaseTableRow
            v-for="session in items"
            :key="session.conversation_id"
            :item="session"
            class="cursor-pointer hover:bg-n-alpha-1"
            data-test="session"
            @click="openSession(session)"
          >
            <BaseTableCell class="whitespace-nowrap">
              {{ whenText(session) }}
            </BaseTableCell>
            <BaseTableCell>
              <router-link
                :to="{
                  name: 'ai_agent_session',
                  params: { conversationId: session.conversation_id },
                }"
                class="text-n-teal-11 hover:underline"
                @click.stop
              >
                {{
                  t('AI_AGENT.SESSIONS.CONVERSATION', {
                    id: session.conversation_id,
                  })
                }}
              </router-link>
            </BaseTableCell>
            <BaseTableCell>
              {{ t(`AI_AGENT.SESSIONS.CHANNEL.${session.channel}`) }}
            </BaseTableCell>
            <BaseTableCell>{{ session.turns }}</BaseTableCell>
            <BaseTableCell>
              <div class="flex flex-wrap gap-1">
                <Label
                  v-for="label in session.labels"
                  :key="label"
                  :label="label"
                  compact
                >
                  <template #icon>
                    <span class="i-lucide-tag size-3" aria-hidden="true" />
                  </template>
                </Label>
              </div>
            </BaseTableCell>
            <BaseTableCell>
              <Label
                :label="t(`AI_AGENT.SESSIONS.OUTCOME.${session.outcome}`)"
                :color="SESSION_OUTCOMES[session.outcome].color"
                compact
              />
            </BaseTableCell>
            <BaseTableCell align="end">
              {{ money(session.cost_usd) }}
            </BaseTableCell>
          </BaseTableRow>
        </template>
      </BaseTable>
      <div v-if="nextBefore" class="flex justify-center">
        <Button
          color="teal"
          :label="t('AI_AGENT.SESSIONS.LOAD_MORE')"
          :is-loading="loadingMore"
          slate
          data-test="load-more"
          @click="load({ more: true })"
        />
      </div>
    </template>
  </div>
</template>
