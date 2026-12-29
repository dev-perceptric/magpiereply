<script setup>
import { computed, inject, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import voiceAgentsAPI from 'dashboard/api/voiceAgents';
import Button from 'dashboard/components-next/button/Button.vue';
import EmptyStateLayout from 'dashboard/components-next/EmptyStateLayout.vue';
import Label from 'dashboard/components-next/label/Label.vue';
import Spinner from 'dashboard/components-next/spinner/Spinner.vue';
import BaseTable from 'dashboard/components-next/table/BaseTable.vue';
import BaseTableCell from 'dashboard/components-next/table/BaseTableCell.vue';
import BaseTableRow from 'dashboard/components-next/table/BaseTableRow.vue';
import { dynamicTime, formatDuration } from 'shared/helpers/timeHelper';
import AgentPageHeader from '../../components/AgentPageHeader.vue';
import { CALL_OUTCOMES } from '../../constants/voice';

// The server's page size. A full page means there may be more.
const PAGE_SIZE = 30;

const { t } = useI18n();
const router = useRouter();
const { agent } = inject('voiceAgent');

const calls = ref([]);
const isLoading = ref(true);
const hasMore = ref(false);
const error = ref('');

const load = async before => {
  isLoading.value = true;
  error.value = '';
  try {
    const { data } = await voiceAgentsAPI.calls({
      agentId: agent.value.id,
      before,
    });
    calls.value = before ? [...calls.value, ...data.calls] : data.calls;
    hasMore.value = data.calls.length === PAGE_SIZE;
  } catch {
    error.value = t('AI_AGENT.VOICE.CALLS.ERROR');
  } finally {
    isLoading.value = false;
  }
};
onMounted(() => load());

const headers = computed(() =>
  ['WHEN', 'CALLER', 'SUMMARY', 'OUTCOME', 'LENGTH'].map(key =>
    t(`AI_AGENT.VOICE.CALLS.${key}`)
  )
);
const whenOf = call =>
  dynamicTime(Math.floor(new Date(call.started_at) / 1000));
const callRoute = call => ({
  name: 'ai_agent_voice_call',
  params: { callId: call.id },
});
</script>

<template>
  <div class="flex flex-col gap-6 max-w-5xl">
    <AgentPageHeader :title="t('AI_AGENT.NAV.CALLS')" />
    <p v-if="error" role="alert" class="m-0 text-body-main text-n-ruby-11">
      {{ error }}
    </p>
    <div v-if="isLoading && !calls.length" class="flex justify-center py-20">
      <Spinner />
    </div>
    <EmptyStateLayout
      v-else-if="!calls.length && !error"
      figure="bubbles"
      tone="teal"
      :title="t('AI_AGENT.VOICE.CALLS.EMPTY')"
      :subtitle="t('AI_AGENT.VOICE.CALLS.EMPTY_BODY')"
    />
    <div v-else-if="calls.length" class="overflow-x-auto">
      <BaseTable :headers="headers" :items="calls">
        <template #row="{ items }">
          <BaseTableRow
            v-for="call in items"
            :key="call.id"
            :item="call"
            class="cursor-pointer hover:bg-n-alpha-1"
            data-test="call"
            @click="router.push(callRoute(call))"
          >
            <BaseTableCell class="whitespace-nowrap">
              {{ whenOf(call) }}
            </BaseTableCell>
            <BaseTableCell class="whitespace-nowrap">
              <router-link
                :to="callRoute(call)"
                class="tabular-nums text-n-teal-11 hover:underline"
                @click.stop
              >
                {{ call.from || t('AI_AGENT.VOICE.CALLS.UNKNOWN_CALLER') }}
              </router-link>
            </BaseTableCell>
            <BaseTableCell>
              <span class="line-clamp-2 text-pretty">{{ call.summary }}</span>
            </BaseTableCell>
            <BaseTableCell>
              <Label
                v-if="call.outcome"
                :label="
                  t(
                    `AI_AGENT.VOICE.CALLS.OUTCOMES.${call.outcome.toUpperCase()}`
                  )
                "
                :color="CALL_OUTCOMES[call.outcome].color"
                compact
              />
            </BaseTableCell>
            <BaseTableCell class="tabular-nums">
              {{ formatDuration(call.seconds) }}
            </BaseTableCell>
          </BaseTableRow>
        </template>
      </BaseTable>
      <div v-if="hasMore" class="flex justify-center pt-4">
        <Button
          :label="t('AI_AGENT.VOICE.MORE')"
          :is-loading="isLoading"
          variant="faded"
          color="slate"
          size="sm"
          @click="load(calls.at(-1).id)"
        />
      </div>
    </div>
  </div>
</template>
