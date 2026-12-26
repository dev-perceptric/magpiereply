<script setup>
import { computed, inject, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from 'dashboard/components-next/button/Button.vue';
import Spinner from 'dashboard/components-next/spinner/Spinner.vue';
import AgentPageHeader from '../components/AgentPageHeader.vue';
import ChangeReview from '../components/ChangeReview.vue';
import MissedPages from '../components/MissedPages.vue';
import { useChangeSet } from '../composables/useChangeSet';
import {
  SETUP_POLL_MS,
  DRAFT_POLL_MS,
  ORIGIN_ICONS,
} from '../constants/drafting';

const props = defineProps({
  setId: { type: String, required: true },
});
const { t, locale } = useI18n();
const { openPublish, unpublished } = inject('aiAgent');
const review = useChangeSet(() => props.setId);
const { set, changes, pending, working, loading, error, saving } = review;

const madeAt = computed(() =>
  new Intl.DateTimeFormat(locale.value, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(set.value.created_at))
);
const isReady = computed(() => set.value?.status === 'ready');
const missed = computed(() => set.value?.missed_sections ?? []);
const hasPublish = computed(
  () => isReady.value && (pending.value.length || unpublished.value.length)
);

watch(
  () => props.setId,
  async () => {
    review.stopPolling();
    await review.load();
    if (working.value) {
      review.poll(set.value.origin === 'build' ? SETUP_POLL_MS : DRAFT_POLL_MS);
    }
  },
  { immediate: true }
);
</script>

<template>
  <div class="flex flex-col gap-6 max-w-3xl">
    <AgentPageHeader
      :title="t('AI_AGENT.REVIEW.TITLE')"
      :icon="ORIGIN_ICONS[set?.origin]"
    >
      <template #actions>
        <template v-if="pending.length">
          <Button
            size="sm"
            variant="ghost"
            color="slate"
            icon="i-lucide-x"
            :label="t('AI_AGENT.REVIEW.DROP_ALL')"
            :disabled="saving !== null"
            @click="review.dropAll()"
          />
          <Button
            size="sm"
            variant="faded"
            color="teal"
            icon="i-lucide-check"
            :label="t('AI_AGENT.REVIEW.KEEP_ALL')"
            :is-loading="saving === 'all'"
            :disabled="saving !== null"
            @click="review.keepAll()"
          />
        </template>
        <Button
          v-if="hasPublish"
          size="sm"
          color="teal"
          icon="i-lucide-rocket"
          :label="t('AI_AGENT.REVIEW.PUBLISH')"
          :disabled="pending.length > 0"
          aria-describedby="publish-hint"
          @click="openPublish()"
        />
      </template>
    </AgentPageHeader>
    <div v-if="set" class="flex flex-col gap-1">
      <p class="m-0 text-body-main text-n-slate-11 text-pretty">
        {{
          t('AI_AGENT.REVIEW.MADE', {
            origin: t(`AI_AGENT.REVIEW.ORIGINS.${set.origin.toUpperCase()}`),
            date: madeAt,
          })
        }}
      </p>
      <p
        v-if="set.request"
        class="m-0 text-body-main text-n-slate-12 whitespace-pre-wrap break-words text-pretty"
      >
        {{ set.request }}
      </p>
      <p
        v-if="pending.length"
        id="publish-hint"
        class="m-0 text-label-small text-n-slate-11 text-pretty"
      >
        {{ t('AI_AGENT.REVIEW.PUBLISH_HINT') }}
      </p>
    </div>
    <p
      v-if="error"
      role="alert"
      class="m-0 text-body-main text-n-ruby-11 text-pretty"
    >
      {{ error }}
    </p>
    <MissedPages v-if="missed.length" :sections="missed" />
    <div v-if="loading && !set" class="flex justify-center py-20">
      <Spinner />
    </div>
    <p
      v-else-if="working"
      role="status"
      class="flex items-center gap-2 m-0 text-body-main text-n-slate-11 text-pretty"
    >
      <Spinner />
      {{ t('AI_AGENT.REVIEW.WORKING') }}
    </p>
    <p
      v-else-if="isReady && !changes.length && !missed.length"
      class="m-0 text-body-main text-n-slate-11 text-pretty"
    >
      {{ t('AI_AGENT.REVIEW.EMPTY') }}
    </p>
    <ChangeReview
      v-else-if="changes.length"
      :changes="changes"
      :change-errors="review.changeErrors.value"
      :saving="saving"
      @keep="review.keep"
      @drop="review.drop"
    />
  </div>
</template>
