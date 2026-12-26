<script setup>
import { onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import Button from 'dashboard/components-next/button/Button.vue';
import Spinner from 'dashboard/components-next/spinner/Spinner.vue';
import AgentPageHeader from '../components/AgentPageHeader.vue';
import AnswerRows from '../components/AnswerRows.vue';
import ConversationsSwitch from '../components/ConversationsSwitch.vue';
import OpenQuestions from '../components/OpenQuestions.vue';
import SectionBranch from '../components/SectionBranch.vue';
import SectionTitle from '../components/SectionTitle.vue';
import { useAnswers } from '../composables/useAnswers';

// What customers ask most, what Magpie can answer, and the few questions only the team can settle.
const { t } = useI18n();
const router = useRouter();
const {
  run,
  isLoading,
  isSearching,
  isStarting,
  isSaving,
  problem,
  known,
  live,
  asking,
  missing,
  total,
  share,
  load,
  search,
  save,
  skip,
} = useAnswers();
const includeConversations = ref(false);
onMounted(load);
</script>

<template>
  <div class="flex flex-col gap-8 max-w-3xl">
    <AgentPageHeader :title="t('AI_AGENT.NAV.ANSWERS')" />

    <div v-if="isLoading" class="flex justify-center py-10">
      <Spinner />
    </div>
    <template v-else>
      <section class="flex flex-col gap-3">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <ConversationsSwitch
            v-model="includeConversations"
            :disabled="isSearching"
          />
          <Button
            :color="run ? 'slate' : 'teal'"
            :variant="run ? 'faded' : 'solid'"
            size="sm"
            icon="i-lucide-search"
            :label="t('AI_AGENT.ANSWERS.SEARCH')"
            :disabled="isSearching"
            :is-loading="isStarting"
            data-test="find-answers"
            @click="search(includeConversations)"
          />
        </div>
        <p
          v-if="isSearching"
          role="status"
          class="flex items-center gap-2 m-0 text-body-main text-n-slate-12"
        >
          <Spinner :size="16" />
          {{ t('AI_AGENT.ANSWERS.SEARCHING') }}
          <span
            v-tooltip.top="t('AI_AGENT.ANSWERS.SEARCHING_HINT')"
            role="img"
            tabindex="0"
            :aria-label="t('AI_AGENT.ANSWERS.SEARCHING_HINT')"
            class="i-lucide-info size-3.5 shrink-0 text-n-slate-9 cursor-help"
          />
        </p>
        <p
          v-else-if="problem"
          role="alert"
          class="m-0 text-body-main text-n-ruby-11 text-pretty"
        >
          {{ problem }}
        </p>
      </section>

      <section v-if="total" class="flex flex-col gap-3">
        <SectionTitle
          icon="i-lucide-gauge"
          :title="t('AI_AGENT.ANSWERS.SCORE')"
        >
          <span
            class="ms-auto text-body-main font-medium tabular-nums text-n-slate-12"
            data-test="score"
          >
            {{
              t('AI_AGENT.ANSWERS.SCORE_VALUE', {
                answered: known.length,
                total,
              })
            }}
          </span>
        </SectionTitle>
        <progress
          class="w-full h-1.5 overflow-hidden rounded-full appearance-none bg-n-alpha-2 [&::-webkit-progress-bar]:bg-transparent [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-n-teal-9 [&::-moz-progress-bar]:bg-n-teal-9"
          max="100"
          :value="share"
          :aria-label="t('AI_AGENT.ANSWERS.SCORE')"
        />
      </section>

      <OpenQuestions
        v-if="asking.length"
        :questions="asking"
        :is-saving="isSaving"
        @save="save"
        @skip="skip"
      />

      <section v-if="missing.length" class="flex flex-col gap-2">
        <SectionTitle
          icon="i-lucide-circle-dashed"
          :title="t('AI_AGENT.ANSWERS.MISSING')"
        />
        <SectionBranch>
          <AnswerRows :answers="missing" :is-saving="isSaving" @save="save" />
        </SectionBranch>
      </section>

      <section v-if="known.length" class="flex flex-col gap-2">
        <SectionTitle
          icon="i-lucide-circle-check"
          :title="t('AI_AGENT.ANSWERS.KNOWN')"
        >
          <span
            v-tooltip.top="t('AI_AGENT.ANSWERS.KNOWN_HINT')"
            role="img"
            tabindex="0"
            :aria-label="t('AI_AGENT.ANSWERS.KNOWN_HINT')"
            class="i-lucide-info size-3.5 shrink-0 text-n-slate-9 cursor-help"
          />
        </SectionTitle>
        <SectionBranch>
          <AnswerRows :answers="known" :is-saving="isSaving" @save="save" />
        </SectionBranch>
      </section>

      <section v-if="live.length" class="flex flex-col gap-2">
        <SectionTitle
          icon="i-lucide-refresh-cw"
          :title="t('AI_AGENT.ANSWERS.LIVE')"
        >
          <span
            v-tooltip.top="t('AI_AGENT.ANSWERS.LIVE_HINT')"
            role="img"
            tabindex="0"
            :aria-label="t('AI_AGENT.ANSWERS.LIVE_HINT')"
            class="i-lucide-info size-3.5 shrink-0 text-n-slate-9 cursor-help"
          />
          <Button
            :label="t('AI_AGENT.NAV.CONNECTORS')"
            icon="i-lucide-plug"
            variant="ghost"
            color="slate"
            size="sm"
            class="ms-auto"
            @click="router.push({ name: 'ai_agent_connectors' })"
          />
        </SectionTitle>
        <SectionBranch>
          <AnswerRows :answers="live" readonly />
        </SectionBranch>
      </section>
    </template>
  </div>
</template>
