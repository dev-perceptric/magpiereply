<script setup>
import { computed, inject, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import Spinner from 'dashboard/components-next/spinner/Spinner.vue';
import NeedsYouList from '../components/NeedsYouList.vue';
import AgentPageHeader from '../components/AgentPageHeader.vue';
import SectionTitle from '../components/SectionTitle.vue';
import SectionBranch from '../components/SectionBranch.vue';

const { t, locale } = useI18n();
const { agent } = inject('aiAgent');

const overview = ref(null);
const error = ref('');

const anyChannelOn = computed(() =>
  (agent.value?.inboxes || []).some(inbox => inbox.mode !== 'off')
);

const money = value =>
  new Intl.NumberFormat(locale.value, {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);

const percent = (solved, total) => Math.round((solved / total) * 100);
const formatNumber = value => new Intl.NumberFormat(locale.value).format(value);

const summary = computed(() => {
  const last = overview.value.last_30_days;
  const previous = overview.value.previous_30_days;
  const share = percent(last.solved_by_magpie, last.conversations);
  const solved = t('AI_AGENT.OVERVIEW.SUMMARY.SOLVED', {
    solved: formatNumber(last.solved_by_magpie),
    total: formatNumber(last.conversations),
  });
  if (!previous.conversations)
    return `${solved} ${t('AI_AGENT.OVERVIEW.SUMMARY.SHARE', { share })}`;
  const change =
    share - percent(previous.solved_by_magpie, previous.conversations);
  let key = 'SAME';
  if (change > 0) key = 'UP';
  if (change < 0) key = 'DOWN';
  return `${solved} ${t(`AI_AGENT.OVERVIEW.SUMMARY.${key}`, { share, points: Math.abs(change) }, Math.abs(change))}`;
});

const topLabels = computed(() => overview.value.top_labels || []);
const spendLine = computed(() => {
  const { month } = overview.value;
  if (!month) return '';
  return t('AI_AGENT.OVERVIEW.SPEND.LINE', {
    cost: money(month.cost_usd),
    cap: money(month.cap_usd),
  });
});

onMounted(async () => {
  try {
    const { data } = await aiAgentAPI.overview();
    overview.value = data;
  } catch (failure) {
    error.value =
      failure?.response?.data?.error || t('AI_AGENT.OVERVIEW.ERROR');
  }
});
</script>

<template>
  <div class="flex flex-col gap-8 max-w-3xl">
    <AgentPageHeader :title="t('AI_AGENT.OVERVIEW.TITLE')" />
    <p
      v-if="error"
      role="alert"
      class="text-body-main text-n-ruby-11 text-pretty"
    >
      {{ error }}
    </p>
    <div v-else-if="!overview" class="flex justify-center py-20">
      <Spinner />
    </div>
    <template v-else>
      <section class="flex flex-col gap-2">
        <template v-if="overview.last_30_days.conversations">
          <p class="text-heading-2 text-n-slate-12 text-pretty">
            {{ summary }}
          </p>
          <router-link
            :to="{ name: 'ai_agent_performance' }"
            class="text-body-main text-n-teal-11 hover:underline text-pretty"
          >
            {{ t('AI_AGENT.OVERVIEW.SEE_PERFORMANCE') }}
          </router-link>
        </template>
        <p v-else-if="anyChannelOn" class="text-heading-2 text-n-slate-12">
          {{ t('AI_AGENT.OVERVIEW.EMPTY_ON') }}
        </p>
        <template v-else>
          <p class="text-heading-2 text-n-slate-12">
            {{ t('AI_AGENT.OVERVIEW.EMPTY') }}
          </p>
          <router-link
            :to="{ name: 'ai_agent_get_started' }"
            class="flex items-center gap-1 text-body-main text-n-teal-11 hover:underline text-pretty"
          >
            <span class="i-lucide-radio size-4" aria-hidden="true" />
            {{ t('AI_AGENT.OVERVIEW.EMPTY_ACTION') }}
          </router-link>
        </template>
      </section>
      <section v-if="spendLine" class="flex items-center gap-2">
        <span
          class="i-lucide-wallet size-4 text-n-slate-11"
          aria-hidden="true"
        />
        <p class="text-body-main text-n-slate-12 text-pretty">
          {{ spendLine }}
        </p>
        <router-link
          :to="{ name: 'ai_agent_spend' }"
          class="text-body-main text-n-teal-11 hover:underline text-pretty"
        >
          {{ t('AI_AGENT.OVERVIEW.SPEND.LINK') }}
        </router-link>
      </section>
      <section v-if="topLabels.length" class="flex flex-col gap-3">
        <SectionTitle
          icon="i-lucide-tag"
          :title="t('AI_AGENT.OVERVIEW.TOP_LABELS.TITLE')"
        />
        <SectionBranch>
          <ul class="flex flex-col gap-2">
            <li
              v-for="item in topLabels"
              :key="item.label"
              class="flex items-center justify-between gap-4"
            >
              <router-link
                :to="{
                  name: 'ai_agent_sessions',
                  query: { label: item.label, days: '30' },
                }"
                class="flex items-center gap-2 text-body-main text-n-teal-11 hover:underline text-pretty"
              >
                <span class="i-lucide-tag size-4" aria-hidden="true" />
                {{ item.label }}
              </router-link>
              <span class="text-body-main text-n-slate-11 text-pretty">
                {{
                  t(
                    'AI_AGENT.OVERVIEW.TOP_LABELS.CHATS',
                    { count: formatNumber(item.conversations) },
                    item.conversations
                  )
                }}
              </span>
            </li>
          </ul>
        </SectionBranch>
      </section>
      <NeedsYouList :needs="overview.needs" />
    </template>
  </div>
</template>
