<script setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from 'dashboard/components-next/button/Button.vue';
import Label from 'dashboard/components-next/label/Label.vue';
import { METHOD_ICONS, OUTCOMES } from '../constants/turns';

const props = defineProps({
  turn: { type: Object, required: true },
});

const BRAIN_ENGINES = ['magpie', 'parlant'];
const SAFE_PROTOCOLS = ['http:', 'https:'];
const LIMIT_OUTCOMES = ['conversation_cap', 'monthly_limit', 'budget_stop'];
const RULE_PAGES = {
  policy: 'ai_agent_guidance',
  observation: 'ai_agent_observations',
  escalation: 'ai_agent_escalation',
};

const { t, locale } = useI18n();
const openTools = ref(new Set());

const ranBrain = computed(() => BRAIN_ENGINES.includes(props.turn.engine));
const outcome = computed(
  () => OUTCOMES[props.turn.outcome] || OUTCOMES.no_reply
);
const matched = computed(() => props.turn.matched || []);
const usedRules = computed(() => matched.value.filter(rule => rule.selected));
const unusedRules = computed(() =>
  matched.value.filter(rule => !rule.selected)
);
const ruleGroups = computed(() =>
  [
    {
      key: 'rules-used',
      title: t('AI_AGENT.TURNS.RULES_USED'),
      rules: usedRules.value,
    },
    {
      key: 'rules-unused',
      title: t('AI_AGENT.TURNS.RULES_UNUSED'),
      rules: unusedRules.value,
    },
  ].filter(group => group.rules.length)
);
const tools = computed(() => props.turn.tools || []);
const sources = computed(() => props.turn.sources || []);
const labels = computed(() => props.turn.labels || []);
const usage = computed(() => props.turn.usage || []);

const money = value =>
  new Intl.NumberFormat(locale.value, {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  }).format(Number(value) || 0);

const count = value =>
  new Intl.NumberFormat(locale.value).format(Number(value) || 0);

const when = computed(() =>
  new Intl.DateTimeFormat(locale.value, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(props.turn.created_at))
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

const toggleTool = index => {
  const next = new Set(openTools.value);
  if (next.has(index)) next.delete(index);
  else next.add(index);
  openTools.value = next;
};

// Keeps a link only when it is a web address, so an imported `javascript:` URL renders as plain text.
const safeUrl = value => {
  try {
    return SAFE_PROTOCOLS.includes(new URL(value).protocol) ? value : null;
  } catch {
    return null;
  }
};

const showsReply = computed(
  () => ranBrain.value || Boolean(props.turn.reply) || props.turn.handoff
);
const handoffNote = computed(() =>
  LIMIT_OUTCOMES.includes(props.turn.outcome)
    ? t('AI_AGENT.TURNS.HANDOFF_LIMIT_NOTE')
    : t('AI_AGENT.TURNS.HANDOFF_NOTE')
);
const unsupportedLines = computed(() => props.turn.check?.unsupported || []);

const asJson = value => JSON.stringify(value ?? null, null, 2);

const usageTokens = entry =>
  t('AI_AGENT.TURNS.USAGE_ROW', {
    tokensIn: count(
      (Number(entry.input_tokens) || 0) +
        (Number(entry.cached_input_tokens) || 0)
    ),
    tokensOut: count(entry.output_tokens),
  });
</script>

<template>
  <article
    class="flex flex-col gap-4 p-5 rounded-xl outline outline-1 outline-n-container bg-n-solid-1"
    data-test="turn"
  >
    <header class="flex flex-wrap items-center gap-2">
      <time
        :datetime="turn.created_at"
        class="text-body-main text-n-slate-11"
        data-test="turn-time"
      >
        {{ when }}
      </time>
      <Label
        :label="t(`AI_AGENT.TURNS.OUTCOME.${outcome.key}`)"
        :color="outcome.color"
        compact
      />
      <span
        v-if="ranBrain"
        class="text-body-main text-n-slate-11"
        data-test="engine"
      >
        {{ t(`AI_AGENT.TURNS.ENGINE.${turn.engine}`) }}
      </span>
      <span
        v-if="ranBrain"
        class="flex items-center gap-1 ms-auto text-body-main text-n-slate-11"
        data-test="cost"
      >
        <span class="i-lucide-coins size-4" aria-hidden="true" />
        {{
          t('AI_AGENT.TURNS.COST', {
            cost: money(turn.cost_usd),
            tokensIn: count(turn.tokens_in),
            tokensOut: count(turn.tokens_out),
          })
        }}
      </span>
    </header>

    <section v-if="turn.customer_message" class="flex flex-col gap-1">
      <h3 class="m-0 text-label-small text-n-slate-11">
        {{ t('AI_AGENT.TURNS.CUSTOMER') }}
      </h3>
      <p class="m-0 text-body-main text-n-slate-12 whitespace-pre-wrap">
        {{ turn.customer_message }}
      </p>
    </section>

    <section v-if="showsReply" class="flex flex-col gap-1" data-test="reply">
      <template v-if="turn.reply">
        <h3 class="m-0 text-label-small text-n-slate-11">
          {{ t('AI_AGENT.TURNS.REPLY') }}
        </h3>
        <p class="m-0 text-body-main text-n-slate-12 whitespace-pre-wrap">
          {{ turn.reply }}
        </p>
      </template>
      <template v-else-if="turn.handoff">
        <h3 class="m-0 text-label-small text-n-slate-11">
          {{ t('AI_AGENT.TURNS.HANDOFF') }}
        </h3>
        <p class="flex items-center gap-2 m-0 text-body-main text-n-slate-12">
          <span class="i-lucide-user-round size-4" aria-hidden="true" />
          {{ handoffNote }}
        </p>
      </template>
      <p v-else class="m-0 text-body-main text-n-slate-11">
        {{ t('AI_AGENT.TURNS.NO_REPLY') }}
      </p>
    </section>

    <section
      v-for="group in ruleGroups"
      :key="group.key"
      class="flex flex-col gap-2"
      :data-test="group.key"
    >
      <h3 class="m-0 text-label-small text-n-slate-11">{{ group.title }}</h3>
      <ul class="flex flex-col gap-2 m-0 p-0 list-none">
        <li
          v-for="(rule, index) in group.rules"
          :key="ruleKey(rule, index)"
          class="flex flex-col gap-0.5"
        >
          <div class="flex flex-wrap items-center gap-2 text-body-main">
            <span
              :class="METHOD_ICONS[rule.method]"
              class="size-4 text-n-slate-11"
              aria-hidden="true"
            />
            <router-link
              v-if="ruleLink(rule)"
              :to="ruleLink(rule)"
              class="text-n-blue-11 hover:underline"
            >
              {{ rule.title }}
            </router-link>
            <span v-else class="text-n-slate-12">{{ rule.title }}</span>
            <span class="text-label-small text-n-slate-11">
              {{ t(`AI_AGENT.TURNS.METHOD.${rule.method}`) }}
            </span>
          </div>
          <p
            v-if="rule.rationale"
            class="m-0 ps-6 text-body-main text-n-slate-11"
          >
            {{ rule.rationale }}
          </p>
        </li>
      </ul>
    </section>

    <section v-if="tools.length" class="flex flex-col gap-2" data-test="tools">
      <h3 class="m-0 text-label-small text-n-slate-11">
        {{ t('AI_AGENT.TURNS.TOOLS') }}
      </h3>
      <div
        v-for="(tool, index) in tools"
        :key="`${tool.name}-${index}`"
        class="flex flex-col gap-2 p-3 rounded-lg bg-n-alpha-1"
        data-test="tool"
      >
        <div class="flex flex-wrap items-center gap-2">
          <span
            class="i-lucide-wrench size-4 text-n-slate-11"
            aria-hidden="true"
          />
          <span class="text-body-main text-n-slate-12 font-mono">
            {{ tool.name }}
          </span>
          <Label
            v-if="tool.refused"
            :label="t('AI_AGENT.TURNS.REFUSED')"
            color="ruby"
            compact
          />
          <Button
            type="button"
            :label="
              openTools.has(index)
                ? t('AI_AGENT.TURNS.HIDE_DETAILS')
                : t('AI_AGENT.TURNS.SHOW_DETAILS')
            "
            variant="link"
            size="xs"
            class="ms-auto"
            :aria-expanded="openTools.has(index) ? 'true' : 'false'"
            data-test="tool-toggle"
            @click="toggleTool(index)"
          />
        </div>
        <div
          v-if="openTools.has(index)"
          class="flex flex-col gap-2"
          data-test="tool-details"
        >
          <h4 class="m-0 text-label-small text-n-slate-11">
            {{ t('AI_AGENT.TURNS.TOOL_INPUT') }}
          </h4>
          <pre
            class="m-0 p-2 overflow-auto max-h-64 rounded-md bg-n-solid-2 text-n-slate-12 text-xs font-mono whitespace-pre-wrap break-all"
            >{{ asJson(tool.arguments) }}</pre
          >
          <h4 class="m-0 text-label-small text-n-slate-11">
            {{ t('AI_AGENT.TURNS.TOOL_RESULT') }}
          </h4>
          <pre
            class="m-0 p-2 overflow-auto max-h-64 rounded-md bg-n-solid-2 text-n-slate-12 text-xs font-mono whitespace-pre-wrap break-all"
            >{{ asJson(tool.result) }}</pre
          >
          <p v-if="tool.truncated" class="m-0 text-body-main text-n-slate-11">
            {{ t('AI_AGENT.TURNS.TOOL_CUT') }}
          </p>
        </div>
      </div>
    </section>

    <section
      v-if="sources.length"
      class="flex flex-col gap-2"
      data-test="sources"
    >
      <h3 class="m-0 text-label-small text-n-slate-11">
        {{ t('AI_AGENT.TURNS.SOURCES') }}
      </h3>
      <ul class="flex flex-col gap-1 m-0 p-0 list-none">
        <li
          v-for="source in sources"
          :key="source.id"
          class="flex items-center gap-2 text-body-main"
        >
          <span
            class="i-lucide-book-open size-4 text-n-slate-11"
            aria-hidden="true"
          />
          <a
            v-if="safeUrl(source.url)"
            :href="safeUrl(source.url)"
            target="_blank"
            rel="noopener noreferrer"
            class="text-n-blue-11 hover:underline"
          >
            {{ source.title }}
          </a>
          <span v-else class="text-n-slate-12">{{ source.title }}</span>
        </li>
      </ul>
    </section>

    <section v-if="turn.check" class="flex flex-col gap-1" data-test="check">
      <h3 class="m-0 text-label-small text-n-slate-11">
        {{ t('AI_AGENT.TURNS.CHECK') }}
      </h3>
      <p
        v-if="turn.check.passed"
        class="flex items-center gap-2 m-0 text-body-main text-n-teal-11"
      >
        <span class="i-lucide-circle-check size-4" aria-hidden="true" />
        {{ t('AI_AGENT.TURNS.CHECK_PASSED') }}
      </p>
      <template v-else>
        <p class="flex items-center gap-2 m-0 text-body-main text-n-ruby-11">
          <span class="i-lucide-circle-alert size-4" aria-hidden="true" />
          {{
            unsupportedLines.length
              ? t('AI_AGENT.TURNS.CHECK_FAILED')
              : t('AI_AGENT.TURNS.CHECK_FAILED_PLAIN')
          }}
        </p>
        <ul
          v-if="unsupportedLines.length"
          class="flex flex-col gap-1 m-0 ps-6 list-disc"
        >
          <li
            v-for="(line, index) in unsupportedLines"
            :key="index"
            class="text-body-main text-n-slate-12"
          >
            {{ line }}
          </li>
        </ul>
      </template>
    </section>

    <section
      v-if="labels.length"
      class="flex flex-col gap-2"
      data-test="labels"
    >
      <h3 class="m-0 text-label-small text-n-slate-11">
        {{ t('AI_AGENT.TURNS.LABELS') }}
      </h3>
      <div class="flex flex-wrap gap-1">
        <Label v-for="label in labels" :key="label" :label="label" compact>
          <template #icon>
            <span class="i-lucide-tag size-3" aria-hidden="true" />
          </template>
        </Label>
      </div>
    </section>

    <section v-if="usage.length" class="flex flex-col gap-2" data-test="usage">
      <h3 class="m-0 text-label-small text-n-slate-11">
        {{ t('AI_AGENT.TURNS.USAGE') }}
      </h3>
      <ul class="flex flex-col gap-1 m-0 p-0 list-none">
        <li
          v-for="entry in usage"
          :key="entry.model"
          class="flex flex-wrap items-center gap-2 text-body-main"
        >
          <span
            class="i-lucide-coins size-4 text-n-slate-11"
            aria-hidden="true"
          />
          <span class="text-n-slate-12 font-mono">{{ entry.model }}</span>
          <span class="text-n-slate-11">{{ usageTokens(entry) }}</span>
          <span class="ms-auto text-n-slate-12">
            {{ money(entry.cost_usd) }}
          </span>
        </li>
      </ul>
    </section>
  </article>
</template>
