<script setup>
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import SidePanel from 'dashboard/components-next/side-panel/SidePanel.vue';
import { jobForRoute } from '../constants/aiAppTraining';
import { GUIDE_STEPS } from '../constants/pageGuides';
import NumberedSteps from './train-with-ai/NumberedSteps.vue';

// A short guide to one page, in a panel so the page itself stays free of explaining.
const props = defineProps({
  // A key in AI_AGENT.PAGE_GUIDES.
  guide: { type: String, required: true },
  title: { type: String, required: true },
  routeName: { type: String, required: true },
});
const emit = defineEmits(['close']);
const { t } = useI18n();

const words = part => t(`AI_AGENT.PAGE_GUIDES.${props.guide}.${part}`);
const steps = computed(() =>
  GUIDE_STEPS.map(key => ({ key, text: words(key) }))
);
const job = computed(() => jobForRoute(props.routeName));

const panel = ref(null);
onMounted(() => panel.value?.open());
</script>

<template>
  <SidePanel ref="panel" :title="title" width="md" @after-leave="emit('close')">
    <div class="flex flex-col gap-6">
      <p class="m-0 text-body-main text-n-slate-12 text-pretty">
        {{ words('WHAT') }}
      </p>
      <NumberedSteps :steps="steps" />
      <p
        class="flex items-start gap-2.5 px-3.5 py-3 m-0 rounded-lg text-body-main bg-n-alpha-1 text-n-slate-12 text-pretty"
      >
        <span
          class="i-lucide-lightbulb size-4 mt-0.5 shrink-0 text-n-teal-10"
          aria-hidden="true"
        />
        {{ words('TIP') }}
      </p>
      <router-link
        v-if="job"
        :to="{ name: 'ai_agent_train_with_ai', query: { job: job.key } }"
        class="flex items-center gap-2 font-medium text-body-main text-n-teal-11 hover:underline"
        @click="panel?.close()"
      >
        <span class="i-lucide-graduation-cap size-4" aria-hidden="true" />
        {{ t('AI_AGENT.PAGE_GUIDES.WITH_AI') }}
      </router-link>
    </div>
  </SidePanel>
</template>
