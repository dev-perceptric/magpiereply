<script setup>
import { computed, inject, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useAlert } from 'dashboard/composables';
import aiAgentAPI from 'dashboard/api/aiAgent';
import Button from 'dashboard/components-next/button/Button.vue';
import Spinner from 'dashboard/components-next/spinner/Spinner.vue';
import TextArea from 'dashboard/components-next/textarea/TextArea.vue';
import { useAiRequest } from '../composables/useAiRequest';
import {
  DRAFT_POLL_LIMIT_MS,
  DRAFT_POLL_MS,
  MAX_REQUEST,
} from '../constants/drafting';
import SectionTitle from './SectionTitle.vue';

// Say what should be different and it's done, with a way back. Nothing here is live until the agent is.
const emit = defineEmits(['changed']);
const { t } = useI18n();
const { trainChanged, reloadNeeds } = inject('aiAgent');
const { set, changes, pending, working, isStarting, problem, start, keepAll } =
  useAiRequest({ intervalMs: DRAFT_POLL_MS, limitMs: DRAFT_POLL_LIMIT_MS });

const request = ref('');
const isDone = ref(false);
const apply = () => {
  const text = request.value.trim();
  if (!text) return;
  isDone.value = false;
  start(() => aiAgentAPI.askAi({ request: text }));
};
const made = computed(() =>
  changes.value.filter(({ status }) => status === 'kept')
);

watch(
  () => set.value?.status,
  async status => {
    if (status !== 'ready' || isDone.value) return;
    if (pending.value.length) await keepAll();
    isDone.value = true;
    if (made.value.length) {
      request.value = '';
      emit('changed');
    }
  }
);

const isUndoing = ref(false);
const undo = async () => {
  isUndoing.value = true;
  try {
    await aiAgentAPI.undoChangeSet(set.value.id);
    isDone.value = false;
    trainChanged.value += 1;
    reloadNeeds();
    useAlert(t('AI_AGENT.SET_UP.UNDONE'));
    emit('changed');
  } catch (caught) {
    useAlert(caught?.response?.data?.error || t('AI_AGENT.DRAFTING.ERROR'));
  } finally {
    isUndoing.value = false;
  }
};
</script>

<template>
  <section class="flex flex-col gap-3">
    <SectionTitle
      icon="i-lucide-wand-sparkles"
      :title="t('AI_AGENT.SET_UP.CHANGE')"
    />
    <form class="flex flex-col gap-3" @submit.prevent="apply">
      <TextArea
        v-model="request"
        :aria-label="t('AI_AGENT.SET_UP.CHANGE')"
        :placeholder="t('AI_AGENT.SET_UP.CHANGE_PLACEHOLDER')"
        :max-length="MAX_REQUEST"
        :disabled="working"
        auto-height
      />
      <div class="flex flex-wrap items-center gap-3 min-h-8">
        <Button
          type="submit"
          size="sm"
          variant="faded"
          color="slate"
          :label="t('AI_AGENT.SET_UP.APPLY')"
          :disabled="!request.trim() || working"
          :is-loading="isStarting"
        />
        <p
          v-if="working"
          role="status"
          class="flex items-center gap-2 m-0 text-body-main text-n-slate-11"
        >
          <Spinner :size="16" />
          {{ t('AI_AGENT.SET_UP.APPLYING') }}
        </p>
        <p
          v-else-if="problem"
          role="alert"
          class="m-0 text-body-main text-n-ruby-11 text-pretty"
        >
          {{ problem }}
        </p>
        <template v-else-if="isDone">
          <p
            role="status"
            class="flex items-center gap-1.5 m-0 text-body-main text-n-slate-12 text-pretty"
          >
            <span
              v-if="made.length"
              class="i-lucide-circle-check size-4 shrink-0 text-n-teal-10 animate-pop-in"
              aria-hidden="true"
            />
            {{
              made.length
                ? t(
                    'AI_AGENT.SET_UP.CHANGED',
                    { count: made.length },
                    made.length
                  )
                : t('AI_AGENT.REVIEW.EMPTY')
            }}
          </p>
          <Button
            v-if="made.length"
            type="button"
            size="sm"
            variant="ghost"
            color="slate"
            icon="i-lucide-undo-2"
            :label="t('AI_AGENT.SET_UP.UNDO')"
            :is-loading="isUndoing"
            @click="undo"
          />
        </template>
      </div>
    </form>
  </section>
</template>
