<script setup>
import { computed, inject, onBeforeUnmount, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { useAlert } from 'dashboard/composables';
import aiAgentAPI from 'dashboard/api/aiAgent';
import Button from 'dashboard/components-next/button/Button.vue';
import Spinner from 'dashboard/components-next/spinner/Spinner.vue';
import AgentPageHeader from '../components/AgentPageHeader.vue';
import AnswerForm from '../components/AnswerForm.vue';
import AnswerRows from '../components/AnswerRows.vue';
import ConversationsSwitch from '../components/ConversationsSwitch.vue';
import SectionBranch from '../components/SectionBranch.vue';
import SectionTitle from '../components/SectionTitle.vue';
import { ANSWERS_POLL_MS } from '../constants/drafting';

// What customers ask most, what Magpie can answer, and the few questions only the team can settle.
const { t } = useI18n();
const router = useRouter();
const { reloadNeeds } = inject('aiAgent');

const run = ref(null);
const answers = ref([]);
const isLoading = ref(true);
const error = ref('');
const reasonFrom = caught =>
  caught?.response?.data?.error || t('AI_AGENT.ANSWERS.ERROR');

const isSearching = computed(() => run.value?.status === 'working');
const problem = computed(
  () => error.value || (run.value?.status === 'failed' ? run.value.error : '')
);

const ofKind = (...kinds) =>
  answers.value.filter(answer => kinds.includes(answer.kind));
const known = computed(() => ofKind('found', 'answered'));
const live = computed(() => ofKind('live'));
const asking = computed(() => answers.value.filter(answer => answer.ask));
const missing = computed(() =>
  ofKind('conflict', 'missing', 'skipped').filter(answer => !answer.ask)
);
// Live lookups depend on connectors, so they'd make this number look better than it is.
const total = computed(() => answers.value.length - live.value.length);
const share = computed(() =>
  total.value ? Math.round((known.value.length / total.value) * 100) : 0
);

let timer = null;
let isGone = false;
const show = ({ data }) => {
  run.value = data.run;
  answers.value = data.answers;
};
const load = async () => {
  clearTimeout(timer);
  const wasSearching = isSearching.value;
  try {
    show(await aiAgentAPI.answers());
    error.value = '';
  } catch (caught) {
    error.value = reasonFrom(caught);
  } finally {
    isLoading.value = false;
  }
  if (wasSearching && !isSearching.value) reloadNeeds();
  if (isSearching.value && !isGone) timer = setTimeout(load, ANSWERS_POLL_MS);
};

const includeConversations = ref(false);
const isStarting = ref(false);
const search = async () => {
  isStarting.value = true;
  error.value = '';
  try {
    show(
      await aiAgentAPI.searchAnswers({
        includeConversations: includeConversations.value,
      })
    );
    if (!isGone) timer = setTimeout(load, ANSWERS_POLL_MS);
  } catch (caught) {
    error.value = reasonFrom(caught);
  } finally {
    isStarting.value = false;
  }
};

const isSaving = ref(false);
const settle = async request => {
  isSaving.value = true;
  try {
    show(await request());
    reloadNeeds();
    return true;
  } catch (caught) {
    useAlert(reasonFrom(caught));
    return false;
  } finally {
    isSaving.value = false;
  }
};
const save = async (answer, text, done) => {
  if (await settle(() => aiAgentAPI.answerQuestion(answer.id, text))) {
    useAlert(t('AI_AGENT.ANSWERS.SAVED'));
    done?.();
  }
};
const skip = answer => settle(() => aiAgentAPI.skipQuestion(answer.id));

onMounted(load);
onBeforeUnmount(() => {
  isGone = true;
  clearTimeout(timer);
});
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
            @click="search"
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

      <section v-if="asking.length" class="flex flex-col gap-3">
        <SectionTitle
          icon="i-lucide-message-circle-question"
          :title="t('AI_AGENT.ANSWERS.OPEN')"
        >
          <span
            class="ms-auto text-label-small tabular-nums text-n-slate-11"
            data-test="left"
          >
            {{ t('AI_AGENT.ANSWERS.LEFT', { count: asking.length }) }}
          </span>
        </SectionTitle>
        <div
          :key="asking[0].id"
          class="flex flex-col gap-4 p-4 rounded-xl bg-n-solid-1 outline outline-1 outline-n-weak animate-fade-in"
          data-test="ask"
        >
          <div class="flex flex-col gap-1">
            <span
              class="flex flex-wrap items-center gap-x-3 gap-y-1 text-label-small text-n-slate-11"
            >
              {{ asking[0].topic }}
              <span v-if="asking[0].asked" class="flex items-center gap-1">
                <span class="i-lucide-users size-3.5" aria-hidden="true" />
                {{
                  t(
                    'AI_AGENT.ANSWERS.ASKED',
                    { count: asking[0].asked },
                    asking[0].asked
                  )
                }}
              </span>
            </span>
            <h3
              class="m-0 text-heading-2 text-n-slate-12 text-pretty break-words"
            >
              {{ asking[0].question }}
            </h3>
          </div>
          <AnswerForm
            :answer="asking[0]"
            :is-saving="isSaving"
            @save="save(asking[0], $event)"
          >
            <template #actions>
              <Button
                type="button"
                variant="ghost"
                color="slate"
                size="sm"
                :label="t('AI_AGENT.ANSWERS.SKIP')"
                :disabled="isSaving"
                @click="skip(asking[0])"
              />
            </template>
          </AnswerForm>
        </div>
      </section>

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
