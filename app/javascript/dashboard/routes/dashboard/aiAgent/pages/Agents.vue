<script setup>
import { computed, nextTick, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import aiAgentAPI from 'dashboard/api/aiAgent';
import voiceAgentsAPI from 'dashboard/api/voiceAgents';
import { useAlert } from 'dashboard/composables';
import Banner from 'dashboard/components-next/banner/Banner.vue';
import Button from 'dashboard/components-next/button/Button.vue';
import Dialog from 'dashboard/components-next/dialog/Dialog.vue';
import Input from 'dashboard/components-next/input/Input.vue';
import ActionMenu from '../components/ActionMenu.vue';
import FieldLabel from '../components/FieldLabel.vue';
import InlineEditor from '../components/InlineEditor.vue';
import { useVoiceAgents } from '../composables/useVoiceAgents';
import { PAGE_ICONS } from '../constants/pageIcons';
import { VOICE_JOBS } from '../constants/voice';

const { t } = useI18n();
const router = useRouter();
const { status, agents, limited, load } = useVoiceAgents();
const chat = ref(null);

const loadChat = async () => {
  try {
    const { data } = await aiAgentAPI.show();
    chat.value = data;
  } catch {
    chat.value = null;
  }
};
onMounted(() => {
  load();
  loadChat();
});

const STATUS_DOTS = {
  LIVE: 'bg-n-teal-9',
  UNPUBLISHED: 'bg-n-amber-9',
  OFF: 'bg-n-slate-8',
};
const chatStatus = computed(() =>
  chat.value?.inboxes?.some(({ mode }) => ['auto', 'draft'].includes(mode))
    ? 'LIVE'
    : 'OFF'
);
const voiceStatus = agent => {
  if (!agent.published_at) return 'OFF';
  return agent.unpublished ? 'UNPUBLISHED' : 'LIVE';
};
const rows = computed(() => [
  {
    key: 'chat',
    icon: 'i-lucide-message-square-text',
    name: t('AI_AGENT.AGENTS.CHAT_NAME'),
    detail: t('AI_AGENT.AGENTS.CHAT_CHANNELS'),
    status: chatStatus.value,
    to: { name: 'ai_agent_get_started' },
  },
  ...agents.value.map(agent => ({
    key: agent.id,
    icon: 'i-lucide-phone',
    name: agent.name,
    detail:
      agent.numbers.map(({ number }) => number).join(', ') ||
      t('AI_AGENT.AGENTS.NO_NUMBER'),
    usage: t('AI_AGENT.AGENTS.CALLS', { count: agent.calls }, agent.calls),
    status: voiceStatus(agent),
    to: { name: 'ai_agent_voice_agent', params: { agentId: agent.id } },
    agent,
  })),
]);

const reasonFor = failure =>
  failure?.response?.data?.error || t('AI_AGENT.TRAIN.ERROR');

const editor = ref(null);
const isAdding = ref(false);
const isSaving = ref(false);
const name = ref('');
const job = ref(VOICE_JOBS[0].key);
const error = ref('');
const add = async () => {
  isAdding.value = true;
  [name.value, job.value, error.value] = ['', VOICE_JOBS[0].key, ''];
  await nextTick();
  editor.value?.open();
};
const create = async () => {
  if (!name.value.trim() || isSaving.value) return;
  isSaving.value = true;
  try {
    const { data } = await voiceAgentsAPI.createAgent({
      name: name.value.trim(),
      job: job.value,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    });
    router.push({
      name: 'ai_agent_voice_agent',
      params: { agentId: data.agent.id },
    });
  } catch (failure) {
    error.value = reasonFor(failure);
  } finally {
    isSaving.value = false;
  }
};

const deleteDialog = ref(null);
const deleting = ref(null);
const isDeleting = ref(false);
const menuItems = computed(() => [
  {
    label: t('AI_AGENT.TRAIN_LIST.DELETE'),
    action: 'delete',
    icon: 'i-lucide-trash-2',
  },
]);
const askDelete = agent => {
  deleting.value = agent;
  deleteDialog.value?.open();
};
const confirmDelete = async () => {
  isDeleting.value = true;
  try {
    await voiceAgentsAPI.deleteAgent(deleting.value.id);
    await load();
    deleteDialog.value?.close();
  } catch (failure) {
    useAlert(reasonFor(failure));
  } finally {
    isDeleting.value = false;
  }
};
</script>

<template>
  <main
    class="w-full h-full overflow-y-auto bg-n-surface-1 px-5 pt-8 pb-24 md:pb-10 lg:px-14 lg:pt-10"
  >
    <div class="flex flex-col gap-6 max-w-4xl mx-auto">
      <header class="flex items-center gap-2.5">
        <span
          class="grid place-content-center size-9 shrink-0 rounded-lg bg-n-teal-3 text-n-teal-11"
          aria-hidden="true"
        >
          <span :class="PAGE_ICONS.ai_agent_agents" class="size-[1.125rem]" />
        </span>
        <h1 class="flex-1 m-0 text-heading-1 text-n-slate-12">
          {{ t('AI_AGENT.AGENTS.TITLE') }}
        </h1>
        <Button
          v-if="status === 'ready'"
          :label="t('AI_AGENT.AGENTS.NEW')"
          icon="i-lucide-plus"
          color="teal"
          size="sm"
          :disabled="isAdding"
          @click="add"
        />
      </header>

      <Banner
        v-if="limited && agents.length"
        color="amber"
        :action-label="t('AI_AGENT.AGENTS.GET_CREDITS')"
        @action="router.push({ name: 'billing_settings_index' })"
      >
        {{ t('AI_AGENT.AGENTS.OUT_OF_CREDITS') }}
      </Banner>

      <InlineEditor
        v-if="isAdding"
        ref="editor"
        icon="i-lucide-phone"
        :title="t('AI_AGENT.AGENTS.NEW')"
        @close="isAdding = false"
      >
        <form
          id="new-agent"
          class="flex flex-col gap-4"
          @submit.prevent="create"
        >
          <div>
            <FieldLabel
              for="new-agent-name"
              icon="i-lucide-user-round"
              :label="t('AI_AGENT.VOICE.AGENT.NAME')"
              :hint="t('AI_AGENT.VOICE.AGENT.NAME_HINT')"
            />
            <Input
              id="new-agent-name"
              v-model="name"
              :placeholder="t('AI_AGENT.AGENTS.NAME_PLACEHOLDER')"
            />
          </div>
          <fieldset class="p-0 m-0 border-0">
            <legend class="p-0">
              <FieldLabel
                icon="i-lucide-briefcase"
                :label="t('AI_AGENT.VOICE.AGENT.JOB')"
              />
            </legend>
            <div class="grid grid-cols-2 gap-2 md:grid-cols-4">
              <label
                v-for="option in VOICE_JOBS"
                :key="option.key"
                class="flex flex-col gap-2 p-3 rounded-lg outline outline-1 -outline-offset-1 cursor-pointer transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-n-teal-9"
                :class="
                  job === option.key
                    ? 'outline-n-teal-8 bg-n-teal-2'
                    : 'outline-n-weak hover:bg-n-alpha-1'
                "
              >
                <input
                  v-model="job"
                  type="radio"
                  name="job"
                  :value="option.key"
                  class="sr-only"
                />
                <span
                  :class="[
                    option.icon,
                    job === option.key ? 'text-n-teal-11' : 'text-n-slate-10',
                  ]"
                  class="size-5"
                  aria-hidden="true"
                />
                <span class="text-body-main font-medium text-n-slate-12">
                  {{ t(`AI_AGENT.AGENTS.JOBS.${option.key.toUpperCase()}`) }}
                </span>
              </label>
            </div>
          </fieldset>
          <p
            v-if="error"
            role="alert"
            class="m-0 text-body-main text-n-ruby-11 text-pretty"
          >
            {{ error }}
          </p>
        </form>
        <template #footer>
          <div class="flex justify-end gap-2">
            <Button
              type="button"
              :label="t('AI_AGENT.VOICE.CANCEL')"
              variant="faded"
              color="slate"
              size="sm"
              @click="editor?.close()"
            />
            <Button
              type="submit"
              form="new-agent"
              :label="t('AI_AGENT.AGENTS.CREATE')"
              color="teal"
              size="sm"
              :disabled="!name.trim()"
              :is-loading="isSaving"
            />
          </div>
        </template>
      </InlineEditor>

      <ul
        class="reset-base list-none flex flex-col divide-y divide-n-weak border-y border-n-weak"
      >
        <li
          v-for="row in rows"
          :key="row.key"
          class="flex items-center gap-2"
          data-test="agent"
        >
          <router-link
            :to="row.to"
            class="flex items-center group/agent flex-1 min-w-0 gap-3 py-3 rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-n-teal-9"
          >
            <span
              class="grid place-content-center size-9 shrink-0 rounded-lg bg-n-alpha-2 text-n-slate-11"
              aria-hidden="true"
            >
              <span :class="row.icon" class="size-[1.125rem]" />
            </span>
            <span class="flex flex-col flex-1 min-w-0">
              <span
                class="text-body-main font-medium text-n-slate-12 truncate transition-colors group-hover/agent:text-n-teal-11"
              >
                {{ row.name }}
              </span>
              <span class="text-label-small text-n-slate-10 truncate">
                {{ row.detail }}
              </span>
            </span>
            <span
              v-if="row.usage"
              class="hidden text-body-main tabular-nums text-n-slate-11 sm:block"
            >
              {{ row.usage }}
            </span>
            <span
              class="flex items-center gap-2 w-32 shrink-0 text-body-main text-n-slate-11"
            >
              <span
                :class="STATUS_DOTS[row.status]"
                class="size-2 rounded-full"
                aria-hidden="true"
              />
              {{ t(`AI_AGENT.AGENTS.STATUS.${row.status}`) }}
            </span>
          </router-link>
          <ActionMenu
            v-if="row.agent"
            :items="menuItems"
            :aria-label="t('AI_AGENT.TRAIN_LIST.MORE', { title: row.name })"
            @select="askDelete(row.agent)"
          />
          <span
            v-else-if="agents.length"
            class="size-8 shrink-0"
            aria-hidden="true"
          />
        </li>
      </ul>
    </div>
    <Dialog
      ref="deleteDialog"
      type="alert"
      :title="t('AI_AGENT.VOICE.DELETE_ITEM', { name: deleting?.name })"
      :description="t('AI_AGENT.AGENTS.DELETE_BODY')"
      :confirm-button-label="t('AI_AGENT.TRAIN_LIST.DELETE')"
      :is-loading="isDeleting"
      @confirm="confirmDelete"
    />
  </main>
</template>
