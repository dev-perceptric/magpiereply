<script setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { useMapGetter } from 'dashboard/composables/store';
import Button from 'dashboard/components-next/button/Button.vue';
import Input from 'dashboard/components-next/input/Input.vue';
import Label from 'dashboard/components-next/label/Label.vue';
import MenuSelect from '../components/MenuSelect.vue';
import { useTrainSection } from '../composables/useTrainSection';
import { useItemStats } from '../composables/useItemStats';
import { MAX_PROCEDURES, COUNT_FROM_SHARE } from '../constants/limits';
import { newProcedure, procedureStatus } from '../constants/procedures';
import AgentPageHeader from '../components/AgentPageHeader.vue';
import ItemStats from '../components/ItemStats.vue';
import SectionTitle from '../components/SectionTitle.vue';

const STATUSES = ['live', 'changed', 'not_published', 'off'];
const STATUS_COLORS = {
  live: 'teal',
  changed: 'amber',
  not_published: 'teal',
  off: 'slate',
};

const { t } = useI18n();
const router = useRouter();
const section = useTrainSection('procedures');
const { statFor } = useItemStats('procedure');
const inboxes = useMapGetter('inboxes/getInboxes');

const search = ref('');
const statusFilter = ref('');
const channelFilter = ref('');

const items = computed(() => section.draft.value?.items ?? []);
const liveItems = computed(() => section.live.value?.items ?? []);

const rows = computed(() =>
  items.value.map(item => ({
    item,
    status: procedureStatus(item, liveItems.value),
    problemCount: (section.problems.value[item.id] ?? []).length,
  }))
);

const matchesChannel = item =>
  !channelFilter.value ||
  item.inbox_ids === 'all' ||
  item.inbox_ids.includes(Number(channelFilter.value));
const matchesSearch = item => {
  const needle = search.value.trim().toLowerCase();
  return !needle || `${item.title} ${item.when}`.toLowerCase().includes(needle);
};
const visible = computed(() =>
  rows.value.filter(
    ({ item, status }) =>
      matchesSearch(item) &&
      matchesChannel(item) &&
      (!statusFilter.value || status === statusFilter.value)
  )
);

const statusOptions = computed(() => [
  { value: '', label: t('AI_AGENT.PROCEDURES.STATUS.ALL') },
  ...STATUSES.map(status => ({
    value: status,
    label: t(`AI_AGENT.PROCEDURES.STATUS.${status.toUpperCase()}`),
  })),
]);
const channelOptions = computed(() => [
  { value: '', label: t('AI_AGENT.PROCEDURES.ALL_CHANNELS') },
  ...inboxes.value.map(inbox => ({ value: inbox.id, label: inbox.name })),
]);

const channelsText = item => {
  if (item.inbox_ids === 'all') return t('AI_AGENT.PROCEDURES.ALL_CHANNELS');
  return item.inbox_ids
    .map(id => inboxes.value.find(inbox => inbox.id === id)?.name)
    .filter(Boolean)
    .join(', ');
};

const open = id =>
  router.push({ name: 'ai_agent_procedure', params: { procedureId: id } });
const openConnectors = () =>
  router.push({ name: 'ai_agent_data', query: { tab: 'connectors' } });

const create = async () => {
  const procedure = newProcedure(t('AI_AGENT.PROCEDURES.UNTITLED'));
  const saved = await section.save({ items: [...items.value, procedure] });
  if (!saved) return;
  // The checker has not seen the new procedure yet; ask again so its problems show up in the list.
  await section.load();
  open(procedure.id);
};

const canCreate = computed(
  () => !!section.draft.value && items.value.length < MAX_PROCEDURES
);
</script>

<template>
  <div class="flex flex-col gap-6 max-w-3xl">
    <AgentPageHeader :title="t('AI_AGENT.EMPTY.PROCEDURES.TITLE')">
      <template #actions>
        <Button
          :label="t('AI_AGENT.PROCEDURES.DATA_CONNECTORS')"
          icon="i-lucide-plug"
          variant="faded"
          color="slate"
          size="sm"
          @click="openConnectors"
        />
        <Button
          color="teal"
          :label="t('AI_AGENT.PROCEDURES.NEW')"
          icon="i-lucide-plus"
          size="sm"
          :disabled="!canCreate || section.saving.value"
          @click="create"
        />
      </template>
    </AgentPageHeader>

    <p
      v-if="section.error.value"
      role="alert"
      class="mb-0 text-body-main text-n-ruby-11 text-pretty"
    >
      {{ section.error.value }}
    </p>

    <section
      v-if="section.draft.value && !items.length"
      class="flex flex-col items-start gap-3 py-10"
    >
      <SectionTitle
        icon="i-lucide-list-checks"
        :title="t('AI_AGENT.PROCEDURES.EMPTY_TITLE')"
      />
      <p class="mb-0 text-body-para text-n-slate-11 text-pretty">
        {{ t('AI_AGENT.PROCEDURES.EMPTY_BODY') }}
      </p>
      <Button
        color="teal"
        :label="t('AI_AGENT.PROCEDURES.NEW')"
        :disabled="section.saving.value"
        @click="create"
      />
    </section>

    <template v-else-if="items.length">
      <div class="flex flex-wrap items-center gap-2">
        <div class="flex-1 min-w-48">
          <Input
            v-model="search"
            type="search"
            size="sm"
            :aria-label="t('AI_AGENT.PROCEDURES.SEARCH')"
            :placeholder="t('AI_AGENT.PROCEDURES.SEARCH')"
          />
        </div>
        <MenuSelect
          v-model="statusFilter"
          :options="statusOptions"
          :aria-label="t('AI_AGENT.PROCEDURES.STATUS_FILTER')"
        />
        <MenuSelect
          v-model="channelFilter"
          :options="channelOptions"
          :aria-label="t('AI_AGENT.PROCEDURES.CHANNEL_FILTER')"
        />
        <span
          v-if="items.length >= MAX_PROCEDURES * COUNT_FROM_SHARE"
          class="text-body-main tabular-nums text-n-slate-11 text-pretty"
        >
          {{
            t('AI_AGENT.PROCEDURES.COUNT', {
              count: items.length,
              max: MAX_PROCEDURES,
            })
          }}
        </span>
      </div>
      <p
        v-if="!visible.length"
        class="mb-0 text-body-main text-n-slate-10 text-pretty"
      >
        {{ t('AI_AGENT.PROCEDURES.NO_MATCH') }}
      </p>
      <ul
        v-else
        class="reset-base list-none m-0 p-0 flex flex-col rounded-xl outline outline-1 outline-n-weak bg-n-solid-1 divide-y divide-n-weak"
      >
        <li
          v-for="{ item, status, problemCount } in visible"
          :key="item.id"
          data-test="procedure"
          class="flex items-center gap-3 px-4 py-3"
        >
          <button
            type="button"
            class="flex flex-col flex-1 min-w-0 gap-0.5 text-start bg-transparent border-0 p-0 cursor-pointer"
            @click="open(item.id)"
          >
            <span class="text-body-main font-medium text-n-slate-12 truncate">
              {{ item.title }}
            </span>
            <span class="text-label-small text-n-slate-11 truncate">
              {{ item.when }}
            </span>
            <ItemStats :stat="statFor(item.id)" layout="line" />
            <span class="text-label-small text-n-slate-10 truncate">
              {{ channelsText(item) }}
            </span>
          </button>
          <span
            v-if="problemCount"
            class="text-label-small text-n-ruby-11 shrink-0 text-pretty"
          >
            {{
              t(
                'AI_AGENT.PROCEDURES.PROBLEMS',
                { count: problemCount },
                problemCount
              )
            }}
          </span>
          <span data-test="status" class="shrink-0">
            <Label
              :label="t(`AI_AGENT.PROCEDURES.STATUS.${status.toUpperCase()}`)"
              :color="STATUS_COLORS[status]"
              compact
            />
          </span>
        </li>
      </ul>
    </template>
  </div>
</template>
