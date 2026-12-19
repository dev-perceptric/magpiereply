<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

const props = defineProps({
  // Train sections with changes that aren't live.
  unpublishedCount: { type: Number, default: 0 },
  // Whether a version was ever published. Before that nothing is live.
  hasPublished: { type: Boolean, default: true },
});

const { t } = useI18n();

const hasChanges = computed(() => props.unpublishedCount > 0);
const dotClass = computed(() => {
  if (hasChanges.value) return 'bg-n-brand';
  return props.hasPublished ? 'bg-n-teal-9' : 'bg-n-slate-9';
});
</script>

<template>
  <router-link
    :to="{ name: 'ai_agent_versions' }"
    class="flex items-center gap-2 px-2.5 h-8 rounded-md outline outline-1 outline-n-weak text-body-main text-n-slate-12 hover:bg-n-alpha-2 focus-visible:outline-2 focus-visible:outline-n-brand"
  >
    <span
      class="i-lucide-git-branch size-4 shrink-0 text-n-slate-11"
      aria-hidden="true"
    />
    <span
      class="size-2 shrink-0 rounded-full"
      :class="dotClass"
      aria-hidden="true"
    />
    <span class="flex-1 whitespace-nowrap">
      {{
        hasChanges
          ? t(
              'AI_AGENT.VERSION_CHIP.DRAFT',
              { count: unpublishedCount },
              unpublishedCount
            )
          : t(
              hasPublished
                ? 'AI_AGENT.VERSION_CHIP.LIVE'
                : 'AI_AGENT.VERSION_CHIP.NOT_PUBLISHED'
            )
      }}
    </span>
  </router-link>
</template>
