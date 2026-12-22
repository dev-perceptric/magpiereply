<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router';
import { useMapGetter } from 'dashboard/composables/store';
import aiAgentAPI from 'dashboard/api/aiAgent';
import Button from 'dashboard/components-next/button/Button.vue';
import Dialog from 'dashboard/components-next/dialog/Dialog.vue';
import Input from 'dashboard/components-next/input/Input.vue';
import Switch from 'dashboard/components-next/switch/Switch.vue';
import TextArea from 'dashboard/components-next/textarea/TextArea.vue';
import { useTrainSection } from '../composables/useTrainSection';
import {
  MAX_PROCEDURE_TITLE,
  MAX_PROCEDURE_WHEN,
  MAX_TEAM_NAME,
} from '../constants/limits';
import { cleanProcedure } from '../constants/procedures';
import StepList from '../components/StepList.vue';
import SectionTitle from '../components/SectionTitle.vue';
import SectionBranch from '../components/SectionBranch.vue';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
// A publish saves what is typed here first, not the stored draft.
// `save` needs the section, so the flusher reaches it through this holder.
const flushEdits = ref(() => true);
const section = useTrainSection('procedures', {
  flush: () => flushEdits.value(),
});
const inboxes = useMapGetter('inboxes/getInboxes');

const procedureId = computed(() => route.params.procedureId);
const items = computed(() => section.draft.value?.items ?? []);
// The procedure as the server has it; `local` is what is on screen.
const saved = computed(() =>
  items.value.find(item => item.id === procedureId.value)
);
const local = ref(null);
const copyOf = procedure =>
  JSON.parse(JSON.stringify(cleanProcedure(procedure)));

watch(
  saved,
  (procedure, previous) => {
    if (!procedure) return;
    // A change from elsewhere, such as a kept AI draft, shows unless an edit is under way.
    const isUntouched =
      !local.value ||
      (previous &&
        JSON.stringify(cleanProcedure(local.value)) ===
          JSON.stringify(cleanProcedure(previous)));
    if (isUntouched) local.value = copyOf(procedure);
  },
  { immediate: true }
);

const notFound = computed(
  () => !section.loading.value && !!section.draft.value && !saved.value
);
const dirty = computed(
  () =>
    !!local.value &&
    !!saved.value &&
    JSON.stringify(cleanProcedure(local.value)) !==
      JSON.stringify(cleanProcedure(saved.value))
);

// Connected apps for the app select.
const apps = ref([]);
onMounted(async () => {
  try {
    const { data } = await aiAgentAPI.apps();
    apps.value = data.apps.filter(app => app.status === 'connected');
  } catch {
    apps.value = [];
  }
});
// The agent refuses a team name that is too long, so those are not offered.
const teams = computed(() =>
  section.teams.value.filter(name => name.length <= MAX_TEAM_NAME)
);

const problemList = computed(
  () => section.problems.value[procedureId.value] ?? []
);
const messagesByStep = computed(() => {
  const byStep = {};
  problemList.value.forEach(({ stepId, message }) => {
    if (stepId) byStep[stepId] = [...(byStep[stepId] ?? []), message];
  });
  return byStep;
});
const goToStep = stepId =>
  document
    .getElementById(`step-${stepId}`)
    ?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });

// Channels: every channel, or the ones ticked.
const allChannels = computed({
  get: () => local.value.inbox_ids === 'all',
  set: all => {
    local.value.inbox_ids = all ? 'all' : [];
  },
});
const toggleInbox = (id, on) => {
  const ids = local.value.inbox_ids.filter(existing => existing !== id);
  local.value.inbox_ids = on ? [...ids, id] : ids;
};

const reason = computed(() => {
  if (!local.value.title.trim()) return 'TITLE';
  if (!allChannels.value && !local.value.inbox_ids.length) return 'CHANNELS';
  return '';
});

const save = async () => {
  if (!dirty.value) return true;
  if (reason.value) return false;
  const next = cleanProcedure({
    ...local.value,
    title: local.value.title.trim(),
  });
  const ok = await section.save({
    items: items.value.map(item => (item.id === next.id ? next : item)),
  });
  if (!ok) return false;
  // What is on screen is now what was saved (the title is trimmed), and the checker results are asked for again.
  local.value = copyOf(next);
  await section.load();
  return true;
};
flushEdits.value = save;
const discard = () => {
  section.discardError();
  local.value = copyOf(saved.value);
};

// Deleting removes the procedure from the section as the server has it, then goes back to the list.
const deleteDialog = ref(null);
const askDelete = () => {
  section.discardError();
  deleteDialog.value?.open();
};
const confirmDelete = async () => {
  const ok = await section.save({
    items: items.value.filter(item => item.id !== procedureId.value),
  });
  if (!ok) return;
  deleteDialog.value?.close();
  router.push({ name: 'ai_agent_procedures' });
};

// Leaving with unsaved changes asks first.
const leaveDialog = ref(null);
let answerLeave = null;
const settle = answer => {
  answerLeave?.(answer);
  answerLeave = null;
};
onBeforeRouteLeave(() => {
  if (!dirty.value) return true;
  return new Promise(resolve => {
    answerLeave = resolve;
    leaveDialog.value?.open();
  });
});
const confirmLeave = () => {
  settle(true);
  leaveDialog.value?.close();
};
</script>

<template>
  <div class="flex flex-col gap-6 max-w-3xl">
    <router-link
      :to="{ name: 'ai_agent_procedures' }"
      class="flex items-center gap-1 text-body-main text-n-slate-11 text-pretty"
    >
      <span class="i-lucide-chevron-left size-4" aria-hidden="true" />
      {{ t('AI_AGENT.PROCEDURES.BACK') }}
    </router-link>

    <p
      v-if="section.error.value && !local"
      role="alert"
      class="mb-0 text-body-main text-n-ruby-11 text-pretty"
    >
      {{ section.error.value }}
    </p>
    <p
      v-else-if="notFound"
      class="mb-0 text-body-main text-n-slate-11 text-pretty"
    >
      {{ t('AI_AGENT.PROCEDURES.NOT_FOUND') }}
    </p>

    <template v-if="local">
      <section
        v-if="problemList.length"
        data-test="problems"
        class="flex flex-col gap-2 p-4 rounded-xl bg-n-ruby-2 outline outline-1 outline-n-ruby-6"
      >
        <h2 class="flex items-center gap-2 m-0 text-heading-3 text-n-ruby-11">
          <span
            class="i-lucide-triangle-alert size-4 shrink-0"
            aria-hidden="true"
          />
          {{ t('AI_AGENT.PROCEDURES.PROBLEMS_TITLE') }}
        </h2>
        <ul class="reset-base list-none m-0 p-0 flex flex-col gap-1">
          <li
            v-for="problem in problemList"
            :key="`${problem.stepId}-${problem.message}`"
            class="flex items-center gap-2 text-body-main text-n-slate-12 text-pretty"
          >
            <span class="flex-1">{{ problem.message }}</span>
            <Button
              v-if="problem.stepId"
              type="button"
              :label="t('AI_AGENT.PROCEDURES.GO_TO_STEP')"
              size="xs"
              variant="ghost"
              color="ruby"
              @click="goToStep(problem.stepId)"
            />
          </li>
        </ul>
      </section>

      <section class="flex flex-col gap-4">
        <Input
          v-model="local.title"
          :label="t('AI_AGENT.PROCEDURES.TITLE')"
          :aria-label="t('AI_AGENT.PROCEDURES.TITLE')"
          :maxlength="MAX_PROCEDURE_TITLE"
        />
        <TextArea
          v-model="local.when"
          auto-height
          show-character-count
          :label="t('AI_AGENT.PROCEDURES.WHEN')"
          :message="t('AI_AGENT.PROCEDURES.WHEN_HINT')"
          :max-length="MAX_PROCEDURE_WHEN"
        />
        <fieldset class="flex flex-col gap-2 m-0 p-0 border-0">
          <legend class="mb-1 p-0 text-heading-3 text-n-slate-12">
            {{ t('AI_AGENT.PROCEDURES.CHANNELS') }}
          </legend>
          <label
            class="flex items-center gap-2 text-body-main text-n-slate-12 text-pretty"
          >
            <input
              v-model="allChannels"
              type="radio"
              :value="true"
              class="m-0"
            />
            {{ t('AI_AGENT.PROCEDURES.ALL_CHANNELS') }}
          </label>
          <label
            class="flex items-center gap-2 text-body-main text-n-slate-12 text-pretty"
          >
            <input
              v-model="allChannels"
              type="radio"
              :value="false"
              class="m-0"
            />
            {{ t('AI_AGENT.PROCEDURES.SPECIFIC_CHANNELS') }}
          </label>
          <ul
            v-if="!allChannels"
            class="reset-base list-none m-0 p-0 flex flex-col gap-1 ms-6"
          >
            <li
              v-if="!inboxes.length"
              class="text-body-main text-n-slate-11 text-pretty"
            >
              {{ t('AI_AGENT.PROCEDURES.NO_INBOXES') }}
            </li>
            <li v-for="inbox in inboxes" :key="inbox.id">
              <label
                class="flex items-center gap-2 text-body-main text-n-slate-12 text-pretty"
              >
                <input
                  type="checkbox"
                  class="m-0"
                  :checked="local.inbox_ids.includes(inbox.id)"
                  @change="toggleInbox(inbox.id, $event.target.checked)"
                />
                {{ inbox.name }}
              </label>
            </li>
          </ul>
        </fieldset>
        <label
          class="flex items-center gap-2 text-body-main text-n-slate-12 text-pretty"
        >
          <Switch v-model="local.enabled" color="teal" />
          {{ t('AI_AGENT.PROCEDURES.ON') }}
        </label>
      </section>

      <section class="flex flex-col gap-3">
        <SectionTitle
          icon="i-lucide-list-ordered"
          :title="t('AI_AGENT.PROCEDURES.STEPS')"
        />
        <SectionBranch>
          <StepList
            v-model:steps="local.steps"
            :problems="messagesByStep"
            :apps="apps"
            :teams="teams"
          />
        </SectionBranch>
      </section>

      <div class="flex flex-col gap-2 pt-4 border-t border-n-weak">
        <p
          v-if="section.error.value"
          role="alert"
          class="mb-0 text-body-main text-n-ruby-11 text-pretty"
        >
          {{ section.error.value }}
        </p>
        <p
          v-else-if="dirty && reason"
          class="mb-0 text-label-small text-n-slate-11 text-pretty"
        >
          {{ t(`AI_AGENT.PROCEDURES.REASONS.${reason}`) }}
        </p>
        <div class="flex items-center gap-2">
          <Button
            color="teal"
            :label="t('AI_AGENT.PROCEDURES.SAVE')"
            :disabled="!dirty || !!reason"
            :is-loading="section.saving.value"
            @click="save"
          />
          <Button
            :label="t('AI_AGENT.PROCEDURES.DISCARD')"
            variant="ghost"
            color="slate"
            :disabled="!dirty || section.saving.value"
            @click="discard"
          />
          <Button
            :label="t('AI_AGENT.PROCEDURES.DELETE')"
            variant="ghost"
            color="ruby"
            class="ms-auto"
            :disabled="section.saving.value"
            @click="askDelete"
          />
        </div>
      </div>
    </template>

    <Dialog
      ref="deleteDialog"
      type="alert"
      :title="t('AI_AGENT.PROCEDURES.CONFIRM_DELETE')"
      :description="t('AI_AGENT.PROCEDURES.DELETE_BODY')"
      :confirm-button-label="t('AI_AGENT.PROCEDURES.DELETE_CONFIRM')"
      :is-loading="section.saving.value"
      @confirm="confirmDelete"
    />
    <Dialog
      ref="leaveDialog"
      type="alert"
      :title="t('AI_AGENT.PROCEDURES.LEAVE_TITLE')"
      :description="t('AI_AGENT.PROCEDURES.LEAVE_BODY')"
      :confirm-button-label="t('AI_AGENT.PROCEDURES.LEAVE')"
      :cancel-button-label="t('AI_AGENT.PROCEDURES.STAY')"
      @confirm="confirmLeave"
      @close="settle(false)"
    />
  </div>
</template>
