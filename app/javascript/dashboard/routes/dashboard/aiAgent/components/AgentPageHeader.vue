<script setup>
import { computed, inject } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import Button from 'dashboard/components-next/button/Button.vue';
import Label from 'dashboard/components-next/label/Label.vue';
import { PAGE_ICONS } from '../constants/pageIcons';
import { GROUP_ICONS } from '../constants/channelGroups';

const props = defineProps({
  title: { type: String, required: true },
  // Defaults to the page's own icon from the menu.
  icon: { type: String, default: '' },
  beta: { type: Boolean, default: false },
});

const { t } = useI18n();
const route = useRoute();

// A Deploy page takes its channel's icon, so the title matches the menu link.
// Some tests mount a page with no router, so the route can be missing.
const pageIcon = computed(
  () =>
    props.icon ||
    GROUP_ICONS[route?.params?.channel] ||
    PAGE_ICONS[route?.name] ||
    ''
);
const { openPreview, sidebar } = inject('aiAgent', {});

const menuLabel = computed(() =>
  sidebar?.isCollapsed.value
    ? t('AI_AGENT.HEADER.SHOW_MENU')
    : t('AI_AGENT.HEADER.HIDE_MENU')
);
</script>

<template>
  <header class="flex flex-wrap items-center gap-2.5">
    <Button
      icon="i-lucide-panel-left"
      variant="ghost"
      color="slate"
      size="sm"
      class="hidden lg:flex"
      :aria-label="menuLabel"
      @click="sidebar?.toggleSidebar()"
    />
    <span
      v-if="pageIcon"
      class="flex items-center justify-center size-8 shrink-0 rounded-lg bg-n-teal-3 text-n-teal-11"
      aria-hidden="true"
    >
      <span :class="pageIcon" class="size-4" />
    </span>
    <h1 class="m-0 text-heading-1 text-n-slate-12">{{ title }}</h1>
    <Label v-if="beta" :label="t('AI_AGENT.HEADER.BETA')" color="teal" compact>
      <template #icon>
        <span class="i-lucide-flask-conical size-3" aria-hidden="true" />
      </template>
    </Label>
    <div class="flex items-center gap-2 ms-auto">
      <slot name="actions" />
      <Button
        :label="t('AI_AGENT.HEADER.PREVIEW')"
        icon="i-lucide-message-square-text"
        variant="ghost"
        color="slate"
        size="sm"
        @click="openPreview?.()"
      />
    </div>
  </header>
</template>
