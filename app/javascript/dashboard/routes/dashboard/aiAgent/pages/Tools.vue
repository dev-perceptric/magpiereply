<script setup>
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import Switch from 'dashboard/components-next/switch/Switch.vue';
import { useTrainSection } from '../composables/useTrainSection';
import { useItemStats } from '../composables/useItemStats';
import { TOOLS } from '../constants/tools';
import { COSTS } from '../constants/agentSettings';
import { PROVIDER_NAMES } from '../constants/procedures';
import AgentPageHeader from '../components/AgentPageHeader.vue';
import AppLogo from '../components/AppLogo.vue';
import ItemStats from '../components/ItemStats.vue';
import ItemTable from '../components/ItemTable.vue';
import SectionTitle from '../components/SectionTitle.vue';

const GROUPS = [
  { source: 'app', icon: 'i-lucide-plug' },
  { source: 'built_in', icon: 'i-lucide-box' },
];

const { t } = useI18n();
const tools = useTrainSection('tools');
const procedures = useTrainSection('procedures');
const { statFor } = useItemStats('tool');

// Providers that are signed in. Until the list loads, every app tool
// offers its Connect link.
const connected = ref([]);
onMounted(async () => {
  try {
    const { data } = await aiAgentAPI.apps();
    connected.value = data.apps
      .filter(app => app.status === 'connected')
      .map(app => app.provider);
  } catch {
    connected.value = [];
  }
});

const consequential = computed(() => tools.draft.value?.consequential ?? []);

const hasToolStep = (steps, stepTool) =>
  (steps ?? []).some(
    step =>
      (step.kind === 'tool' && step.tool === stepTool) ||
      hasToolStep(step.then, stepTool) ||
      hasToolStep(step.otherwise, stepTool)
  );

// Where a tool is used beyond every chat: the procedures that call it.
const usedIn = tool => {
  if (tool.name === 'start_procedure') {
    return t('AI_AGENT.TOOLS.PROCEDURE_CHATS');
  }
  if (!tool.stepTool) return '';
  const titles = (procedures.draft.value?.items ?? [])
    .filter(item => item.enabled && hasToolStep(item.steps, tool.stepTool))
    .map(item => item.title);
  return titles.length
    ? t('AI_AGENT.TOOLS.IN_PROCEDURES', { names: titles.join(', ') })
    : '';
};

const key = name => name.toUpperCase();
const appName = tool => PROVIDER_NAMES[tool.app] ?? tool.app;

const groups = computed(() =>
  GROUPS.map(group => ({
    ...group,
    tools: TOOLS.filter(tool => tool.source === group.source),
  })).filter(group => group.tools.length)
);

const lead = computed(() => [
  {
    key: 'tool',
    label: t('AI_AGENT.TOOLS.COLUMNS.TOOL'),
    icon: 'i-lucide-wrench',
  },
]);
const trail = computed(() => [
  {
    key: 'confirm',
    label: t('AI_AGENT.TOOLS.COLUMNS.CONFIRM'),
    hint: t('AI_AGENT.TOOLS.CONSEQUENTIAL.HINT', {
      cost: `$${COSTS.tool_review}`,
    }),
    icon: 'i-lucide-shield-check',
    align: 'end',
    class: 'w-44',
  },
]);

const toggle = (name, on) => {
  const rest = consequential.value.filter(item => item !== name);
  tools.save({
    ...tools.draft.value,
    consequential: on ? [...rest, name] : rest,
  });
};
</script>

<template>
  <div class="flex flex-col gap-8 max-w-4xl">
    <AgentPageHeader :title="t('AI_AGENT.EMPTY.TOOLS.TITLE')" />
    <template v-if="tools.draft.value">
      <section
        v-for="group in groups"
        :key="group.source"
        class="flex flex-col gap-3"
      >
        <SectionTitle
          :icon="group.icon"
          :title="t(`AI_AGENT.TOOLS.GROUPS.${key(group.source)}`)"
        >
          <span class="text-body-main font-normal text-n-slate-10 text-pretty">
            {{ group.tools.length }}
          </span>
        </SectionTitle>
        <ItemTable :lead="lead" :trail="trail">
          <tr
            v-for="tool in group.tools"
            :key="tool.name"
            :data-test="`tool-${tool.name}`"
            class="transition-colors duration-100 hover:bg-n-alpha-1"
          >
            <td class="px-3 py-2.5">
              <div class="flex items-center gap-3">
                <AppLogo
                  v-if="tool.app"
                  :app="tool.app"
                  size="sm"
                  class="self-start mt-0.5"
                  :fallback-icon="tool.icon"
                />
                <span
                  v-else
                  class="grid self-start place-content-center mt-0.5 size-5 shrink-0 rounded-md bg-n-teal-3 text-n-teal-11"
                  aria-hidden="true"
                >
                  <span class="size-3" :class="tool.icon" />
                </span>
                <div class="flex flex-col min-w-0 gap-0.5">
                  <span class="font-medium text-n-slate-12">
                    {{ t(`AI_AGENT.TOOLS.ITEMS.${key(tool.name)}.TITLE`) }}
                  </span>
                  <span class="text-n-slate-11 text-pretty">
                    {{ t(`AI_AGENT.TOOLS.ITEMS.${key(tool.name)}.BODY`) }}
                  </span>
                  <span
                    v-if="usedIn(tool)"
                    class="flex items-center gap-1 text-label-small text-n-slate-10 text-pretty"
                  >
                    <span
                      class="i-lucide-list-checks size-3 shrink-0"
                      aria-hidden="true"
                    />
                    {{ usedIn(tool) }}
                  </span>
                  <router-link
                    v-if="tool.app && !connected.includes(tool.app)"
                    :to="{
                      name: 'ai_agent_data',
                      query: { tab: 'connectors' },
                    }"
                    class="flex items-center gap-1 w-fit text-label-small font-medium text-n-teal-11 hover:underline text-pretty"
                  >
                    {{ t('AI_AGENT.TOOLS.CONNECT', { app: appName(tool) }) }}
                    <span
                      class="i-lucide-arrow-right size-3"
                      aria-hidden="true"
                    />
                  </router-link>
                </div>
              </div>
            </td>
            <ItemStats layout="cells" :stat="statFor(tool.name)" />
            <td class="px-3 py-2.5">
              <div class="flex items-center justify-end gap-1.5">
                <span
                  v-if="tool.locked"
                  v-tooltip.top="t('AI_AGENT.TOOLS.CONSEQUENTIAL.LOCKED')"
                  role="img"
                  tabindex="0"
                  :aria-label="t('AI_AGENT.TOOLS.CONSEQUENTIAL.LOCKED')"
                  class="i-lucide-lock size-3.5 text-n-slate-9 cursor-help"
                />
                <Switch
                  color="teal"
                  :model-value="consequential.includes(tool.name)"
                  :disabled="tool.locked || tools.saving.value"
                  :aria-label="t('AI_AGENT.TOOLS.CONSEQUENTIAL.LABEL')"
                  @update:model-value="toggle(tool.name, $event)"
                />
              </div>
            </td>
          </tr>
        </ItemTable>
      </section>
    </template>
    <p
      v-if="tools.error.value"
      role="alert"
      class="mb-0 text-body-main text-n-ruby-11 text-pretty"
    >
      {{ tools.error.value }}
    </p>
  </div>
</template>
