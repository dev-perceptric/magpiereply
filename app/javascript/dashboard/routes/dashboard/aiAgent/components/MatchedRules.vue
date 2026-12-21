<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { METHOD_ICONS } from '../constants/turns';

const props = defineProps({
  // The rules the brain checked for one turn, as the turn record and Preview return them.
  rules: { type: Array, default: () => [] },
});

const RULE_PAGES = {
  policy: 'ai_agent_guidance',
  observation: 'ai_agent_observations',
  escalation: 'ai_agent_escalation',
};

const { t } = useI18n();

const groups = computed(() =>
  [
    {
      key: 'rules-used',
      title: t('AI_AGENT.TURNS.RULES_USED'),
      rules: props.rules.filter(rule => rule.selected),
    },
    {
      key: 'rules-unused',
      title: t('AI_AGENT.TURNS.RULES_UNUSED'),
      rules: props.rules.filter(rule => !rule.selected),
    },
  ].filter(group => group.rules.length)
);

const ruleLink = rule => {
  if (rule.id === null || rule.id === undefined) return null;
  if (rule.kind === 'procedure') {
    return { name: 'ai_agent_procedure', params: { procedureId: rule.id } };
  }
  const name = RULE_PAGES[rule.kind];
  return name ? { name } : null;
};

const ruleKey = (rule, index) =>
  `${rule.kind}-${rule.id ?? rule.title}-${index}`;
</script>

<template>
  <div v-if="groups.length" class="flex flex-col gap-4">
    <section
      v-for="group in groups"
      :key="group.key"
      class="flex flex-col gap-2"
      :data-test="group.key"
    >
      <h3 class="m-0 text-label-small text-n-slate-11 text-pretty">
        {{ group.title }}
      </h3>
      <ul class="flex flex-col gap-2 m-0 p-0 list-none">
        <li
          v-for="(rule, index) in group.rules"
          :key="ruleKey(rule, index)"
          class="flex flex-col gap-0.5"
        >
          <div
            class="flex flex-wrap items-center gap-2 text-body-main text-pretty"
          >
            <span
              :class="METHOD_ICONS[rule.method]"
              class="size-4 text-n-slate-11"
              aria-hidden="true"
            />
            <router-link
              v-if="ruleLink(rule)"
              :to="ruleLink(rule)"
              class="text-n-teal-11 hover:underline"
            >
              {{ rule.title }}
            </router-link>
            <span v-else class="text-n-slate-12">{{ rule.title }}</span>
            <span class="text-label-small text-n-slate-11 text-pretty">
              {{ t(`AI_AGENT.TURNS.METHOD.${rule.method}`) }}
            </span>
          </div>
          <p
            v-if="rule.rationale"
            class="m-0 ps-6 text-body-main text-n-slate-11 text-pretty"
          >
            {{ rule.rationale }}
          </p>
        </li>
      </ul>
    </section>
  </div>
</template>
