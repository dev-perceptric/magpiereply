<script setup>
import { ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import TextArea from 'dashboard/components-next/textarea/TextArea.vue';
import { useTrainSection } from '../composables/useTrainSection';
import { MAX_COMPANY_SUMMARY, MAX_PERSONA } from '../constants/limits';
import AgentPageHeader from '../components/AgentPageHeader.vue';
import AgentBehavior from '../components/AgentBehavior.vue';
import AgentSafety from '../components/AgentSafety.vue';
import AgentModels from '../components/AgentModels.vue';
import GuidanceBasics from '../components/GuidanceBasics.vue';
import McpAccessCard from '../components/McpAccessCard.vue';
import SectionTitle from '../components/SectionTitle.vue';
import SectionBranch from '../components/SectionBranch.vue';

const { t } = useI18n();
const basics = useTrainSection('basics');
const agent = useTrainSection('agent');

const changeBasics = change =>
  basics.save({ ...basics.draft.value, ...change });
const changeAgent = change => agent.save({ ...agent.draft.value, ...change });

// Text typed here is saved when the field loses focus.
const persona = ref('');
const companySummary = ref('');
watch(
  () => agent.draft.value,
  (value, previous) => {
    // Sync only a field whose saved value changed, so half-typed text in the
    // other box survives.
    if (!previous || value?.persona !== previous.persona) {
      persona.value = value?.persona ?? '';
    }
    if (!previous || value?.company_summary !== previous.company_summary) {
      companySummary.value = value?.company_summary ?? '';
    }
  },
  { immediate: true }
);
const commit = (key, text) => {
  if (text !== agent.draft.value[key]) changeAgent({ [key]: text });
};
</script>

<template>
  <div class="flex flex-col gap-8 max-w-3xl">
    <AgentPageHeader :title="t('AI_AGENT.EMPTY.AGENT.TITLE')" />

    <section class="flex flex-col gap-3">
      <SectionTitle
        icon="i-lucide-message-square-text"
        :title="t('AI_AGENT.AGENT.INSTRUCTIONS.TITLE')"
      />
      <SectionBranch>
        <GuidanceBasics
          v-if="basics.draft.value"
          :basics="basics.draft.value"
          :is-saving="basics.saving.value"
          @change="changeBasics"
        />
        <p
          v-if="basics.error.value"
          role="alert"
          class="mb-0 text-body-main text-n-ruby-11 text-pretty"
        >
          {{ basics.error.value }}
        </p>
        <template v-if="agent.draft.value">
          <TextArea
            id="agent-persona"
            v-model="persona"
            :label="t('AI_AGENT.AGENT.INSTRUCTIONS.PERSONA')"
            :max-length="MAX_PERSONA"
            show-character-count
            auto-height
            @blur="commit('persona', persona)"
          />
          <p class="mb-0 -mt-2 text-body-main text-n-slate-11 text-pretty">
            {{ t('AI_AGENT.AGENT.INSTRUCTIONS.PERSONA_HINT') }}
          </p>
          <TextArea
            id="agent-company-summary"
            v-model="companySummary"
            :label="t('AI_AGENT.AGENT.INSTRUCTIONS.COMPANY_SUMMARY')"
            :max-length="MAX_COMPANY_SUMMARY"
            show-character-count
            auto-height
            @blur="commit('company_summary', companySummary)"
          />
          <p class="mb-0 -mt-2 text-body-main text-n-slate-11 text-pretty">
            {{ t('AI_AGENT.AGENT.INSTRUCTIONS.COMPANY_SUMMARY_HINT') }}
          </p>
        </template>
      </SectionBranch>
    </section>

    <section v-if="agent.draft.value" class="flex flex-col gap-3">
      <SectionTitle
        icon="i-lucide-gauge"
        :title="t('AI_AGENT.AGENT.BEHAVIOR.TITLE')"
      />
      <SectionBranch>
        <AgentBehavior
          :agent="agent.draft.value"
          :is-saving="agent.saving.value"
          @change="changeAgent"
        />
      </SectionBranch>
    </section>
    <section v-if="agent.draft.value" class="flex flex-col gap-3">
      <SectionTitle
        icon="i-lucide-shield-check"
        :title="t('AI_AGENT.AGENT.SAFETY.TITLE')"
      />
      <SectionBranch>
        <AgentSafety
          :agent="agent.draft.value"
          :is-saving="agent.saving.value"
          @change="changeAgent"
        />
      </SectionBranch>
    </section>
    <section class="flex flex-col gap-3">
      <SectionTitle
        icon="i-lucide-cpu"
        :title="t('AI_AGENT.AGENT.MODELS.TITLE')"
      />
      <SectionBranch>
        <AgentModels />
      </SectionBranch>
    </section>
    <section class="flex flex-col gap-3">
      <SectionTitle icon="i-lucide-plug-zap" :title="t('AI_AGENT.MCP.TITLE')" />
      <SectionBranch>
        <McpAccessCard />
      </SectionBranch>
    </section>
    <p
      v-if="agent.error.value"
      role="alert"
      class="mb-0 text-body-main text-n-ruby-11 text-pretty"
    >
      {{ agent.error.value }}
    </p>
  </div>
</template>
