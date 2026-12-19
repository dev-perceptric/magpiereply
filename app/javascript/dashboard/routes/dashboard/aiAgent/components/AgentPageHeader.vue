<script setup>
import { computed, inject } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from 'dashboard/components-next/button/Button.vue';
import Label from 'dashboard/components-next/label/Label.vue';

defineProps({
  title: { type: String, required: true },
  beta: { type: Boolean, default: false },
});

const { t } = useI18n();
const { openPreview, sidebar } = inject('aiAgent', {});

const menuLabel = computed(() =>
  sidebar?.isCollapsed.value
    ? t('AI_AGENT.HEADER.SHOW_MENU')
    : t('AI_AGENT.HEADER.HIDE_MENU')
);
</script>

<template>
  <header class="flex flex-wrap items-center gap-3">
    <Button
      icon="i-lucide-panel-left"
      variant="ghost"
      color="slate"
      size="sm"
      class="hidden lg:flex"
      :aria-label="menuLabel"
      @click="sidebar?.toggleSidebar()"
    />
    <h1 class="m-0 text-heading-1 text-n-slate-12">{{ title }}</h1>
    <Label v-if="beta" :label="t('AI_AGENT.HEADER.BETA')" color="blue" compact>
      <template #icon>
        <span class="i-lucide-flask-conical size-3" aria-hidden="true" />
      </template>
    </Label>
    <div class="flex items-center gap-2 ms-auto">
      <slot name="actions" />
      <Button
        :label="t('AI_AGENT.HEADER.PREVIEW')"
        icon="i-lucide-message-square-text"
        variant="outline"
        color="slate"
        size="sm"
        @click="openPreview?.()"
      />
    </div>
  </header>
</template>
