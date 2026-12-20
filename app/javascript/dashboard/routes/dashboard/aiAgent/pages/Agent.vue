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
    <p class="mb-0 text-body-main text-n-slate-11">
      {{ t('AI_AGENT.EMPTY.AGENT.INTRO') }}
    </p>

    <section class="flex flex-col gap-3">
      <h2 class="flex items-center gap-2 m-0 text-heading-2 text-n-slate-12">
        <span class="i-lucide-message-square-text size-5" aria-hidden="true" />
        {{ t('AI_AGENT.AGENT.INSTRUCTIONS.TITLE') }}
      </h2>
      <GuidanceBasics
        v-if="basics.draft.value"
        :basics="basics.draft.value"
        :is-saving="basics.saving.value"
        @change="changeBasics"
      />
      <p
        v-if="basics.error.value"
        role="alert"
        class="mb-0 text-body-main text-n-ruby-11"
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
        <p class="mb-0 -mt-2 text-body-main text-n-slate-11">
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
        <p class="mb-0 -mt-2 text-body-main text-n-slate-11">
          {{ t('AI_AGENT.AGENT.INSTRUCTIONS.COMPANY_SUMMARY_HINT') }}
        </p>
      </template>
    </section>

    <section v-if="agent.draft.value" class="flex flex-col gap-3">
      <h2 class="flex items-center gap-2 m-0 text-heading-2 text-n-slate-12">
        <span class="i-lucide-gauge size-5" aria-hidden="true" />
        {{ t('AI_AGENT.AGENT.BEHAVIOR.TITLE') }}
      </h2>
      <AgentBehavior
        :agent="agent.draft.value"
        :is-saving="agent.saving.value"
        @change="changeAgent"
      />
    </section>
    <section v-if="agent.draft.value" class="flex flex-col gap-3">
      <h2 class="flex items-center gap-2 m-0 text-heading-2 text-n-slate-12">
        <span class="i-lucide-shield-check size-5" aria-hidden="true" />
        {{ t('AI_AGENT.AGENT.SAFETY.TITLE') }}
      </h2>
      <AgentSafety
        :agent="agent.draft.value"
        :is-saving="agent.saving.value"
        @change="changeAgent"
      />
    </section>
    <section class="flex flex-col gap-3">
      <h2 class="flex items-center gap-2 m-0 text-heading-2 text-n-slate-12">
        <span class="i-lucide-cpu size-5" aria-hidden="true" />
        {{ t('AI_AGENT.AGENT.MODELS.TITLE') }}
      </h2>
      <AgentModels />
    </section>
    <p
      v-if="agent.error.value"
      role="alert"
      class="mb-0 text-body-main text-n-ruby-11"
    >
      {{ agent.error.value }}
    </p>
  </div>
</template>
