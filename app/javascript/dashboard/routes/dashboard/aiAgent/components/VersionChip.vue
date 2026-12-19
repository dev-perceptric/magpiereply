<script setup>
import { useI18n } from 'vue-i18n';

defineProps({
  // Train sections with changes that aren't live.
  unpublishedCount: { type: Number, default: 0 },
});

const { t } = useI18n();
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
      :class="unpublishedCount > 0 ? 'bg-n-brand' : 'bg-n-teal-9'"
      aria-hidden="true"
    />
    <span class="flex-1 whitespace-nowrap">
      {{
        unpublishedCount > 0
          ? t(
              'AI_AGENT.VERSION_CHIP.DRAFT',
              { count: unpublishedCount },
              unpublishedCount
            )
          : t('AI_AGENT.VERSION_CHIP.LIVE')
      }}
    </span>
  </router-link>
</template>
