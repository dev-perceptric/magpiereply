<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import Switch from 'dashboard/components-next/switch/Switch.vue';
import { useTrainSection } from '../composables/useTrainSection';
import { useItemStats } from '../composables/useItemStats';
import { TOOLS, SOURCE_ICONS } from '../constants/tools';
import { COSTS } from '../constants/agentSettings';
import { PROVIDER_NAMES } from '../constants/procedures';
import AgentPageHeader from '../components/AgentPageHeader.vue';
import ItemStats from '../components/ItemStats.vue';

const { t } = useI18n();
const tools = useTrainSection('tools');
const procedures = useTrainSection('procedures');
const { statFor } = useItemStats('tool');

const consequential = computed(() => tools.draft.value?.consequential ?? []);

const hasToolStep = (steps, stepTool) =>
  (steps ?? []).some(
    step =>
      (step.kind === 'tool' && step.tool === stepTool) ||
      hasToolStep(step.then, stepTool) ||
      hasToolStep(step.otherwise, stepTool)
  );

const procedureTitles = tool => {
  if (!tool.stepTool) return [];
  return (procedures.draft.value?.items ?? [])
    .filter(item => item.enabled && hasToolStep(item.steps, tool.stepTool))
    .map(item => item.title);
};

const key = name => name.toUpperCase();

const toggle = (name, on) => {
  const rest = consequential.value.filter(item => item !== name);
  tools.save({
    ...tools.draft.value,
    consequential: on ? [...rest, name] : rest,
  });
};
</script>

<template>
  <div class="flex flex-col gap-6 max-w-3xl">
    <AgentPageHeader :title="t('AI_AGENT.EMPTY.TOOLS.TITLE')" />
    <p class="mb-0 text-body-main text-n-slate-11">
      {{ t('AI_AGENT.EMPTY.TOOLS.INTRO') }}
    </p>
    <ul v-if="tools.draft.value" class="flex flex-col gap-3 p-0 m-0 list-none">
      <li
        v-for="tool in TOOLS"
        :key="tool.name"
        :data-test="`tool-${tool.name}`"
        class="flex flex-col gap-3 p-4 rounded-lg bg-n-solid-1 outline outline-1 outline-n-weak"
      >
        <div class="flex items-start gap-3">
          <span
            class="mt-0.5 size-5 shrink-0 text-n-slate-11"
            :class="[tool.icon]"
            aria-hidden="true"
          />
          <div class="flex flex-col flex-1 gap-0.5">
            <div class="flex flex-wrap items-center gap-2">
              <span class="text-heading-3 text-n-slate-12">
                {{ t(`AI_AGENT.TOOLS.ITEMS.${key(tool.name)}.TITLE`) }}
              </span>
              <span
                class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-label-small bg-n-alpha-2 text-n-slate-11"
              >
                <span
                  class="size-3"
                  :class="[SOURCE_ICONS[tool.source]]"
                  aria-hidden="true"
                />
                {{ t(`AI_AGENT.TOOLS.SOURCES.${key(tool.source)}`) }}
              </span>
            </div>
            <span class="text-body-main text-n-slate-11">
              {{ t(`AI_AGENT.TOOLS.ITEMS.${key(tool.name)}.BODY`) }}
            </span>
            <router-link
              v-if="tool.app"
              :to="{ name: 'ai_agent_data', query: { tab: 'connectors' } }"
              class="text-body-main text-n-teal-11"
            >
              {{
                t('AI_AGENT.TOOLS.NEEDS_APP', {
                  app: PROVIDER_NAMES[tool.app] ?? tool.app,
                })
              }}
            </router-link>
          </div>
        </div>
        <p class="mb-0 text-body-main text-n-slate-11">
          <span class="font-medium text-n-slate-12">
            {{ t('AI_AGENT.TOOLS.USED_IN') }}
          </span>
          {{
            [
              tool.name === 'start_procedure'
                ? t('AI_AGENT.TOOLS.PROCEDURE_CHATS')
                : t('AI_AGENT.TOOLS.EVERY_CHAT'),
              ...procedureTitles(tool),
            ].join(', ')
          }}
        </p>
        <ItemStats :stat="statFor(tool.name)" />
        <div class="flex items-center gap-3">
          <div class="flex flex-col flex-1 gap-0.5">
            <span class="text-body-main font-medium text-n-slate-12">
              {{ t('AI_AGENT.TOOLS.CONSEQUENTIAL.LABEL') }}
            </span>
            <span class="text-body-main text-n-slate-11">
              {{
                tool.locked
                  ? t('AI_AGENT.TOOLS.CONSEQUENTIAL.LOCKED')
                  : t('AI_AGENT.TOOLS.CONSEQUENTIAL.HINT', {
                      cost: `$${COSTS.tool_review}`,
                    })
              }}
            </span>
          </div>
          <Switch
            color="teal"
            :model-value="consequential.includes(tool.name)"
            :disabled="tool.locked || tools.saving.value"
            :aria-label="t('AI_AGENT.TOOLS.CONSEQUENTIAL.LABEL')"
            @update:model-value="toggle(tool.name, $event)"
          />
        </div>
      </li>
    </ul>
    <p
      v-if="tools.error.value"
      role="alert"
      class="mb-0 text-body-main text-n-ruby-11"
    >
      {{ tools.error.value }}
    </p>
  </div>
</template>
