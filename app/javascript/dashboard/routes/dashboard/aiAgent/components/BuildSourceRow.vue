<script setup>
import { useI18n } from 'vue-i18n';
import Button from 'dashboard/components-next/button/Button.vue';
import { sourceStatusText } from '../helpers/sourceStatus';

// One kind of content on Build my agent: what's there with its status, and in the slot a way to add more.
defineProps({
  icon: { type: String, required: true },
  title: { type: String, required: true },
  sources: { type: Array, required: true },
});
const emit = defineEmits(['delete']);
const { t } = useI18n();
</script>

<template>
  <li class="flex items-start gap-3 py-4">
    <span
      :class="icon"
      class="size-4 mt-0.5 shrink-0 text-n-teal-10"
      aria-hidden="true"
    />
    <div class="flex flex-col flex-1 min-w-0 gap-2">
      <p class="m-0 text-body-main font-medium text-n-slate-12 text-pretty">
        {{ title }}
      </p>
      <div
        v-for="source in sources"
        :key="source.id"
        class="flex items-center gap-2"
      >
        <p
          class="flex flex-wrap flex-1 gap-x-2 m-0 min-w-0 text-body-main text-pretty"
        >
          <span class="text-n-slate-12 break-all">
            {{ source.title || source.name }}
          </span>
          <span
            :class="
              source.status === 'failed' ? 'text-n-ruby-11' : 'text-n-slate-11'
            "
          >
            {{ sourceStatusText(t, source) }}
          </span>
        </p>
        <Button
          v-tooltip.top="t('AI_AGENT.CONTENT.SOURCES.DELETE')"
          icon="i-lucide-trash-2"
          size="sm"
          variant="ghost"
          color="slate"
          class="shrink-0"
          :aria-label="
            t('AI_AGENT.CONTENT.SOURCES.DELETE_TITLE', {
              title: source.title || source.name,
            })
          "
          @click="emit('delete', source)"
        />
      </div>
      <slot />
    </div>
  </li>
</template>
