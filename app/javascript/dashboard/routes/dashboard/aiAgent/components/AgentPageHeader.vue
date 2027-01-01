<script setup>
import { computed, inject, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import Button from 'dashboard/components-next/button/Button.vue';
import Label from 'dashboard/components-next/label/Label.vue';
import { DRAFT_PAGES, ORIGIN_ICONS } from '../constants/drafting';
import { PAGE_ICONS } from '../constants/pageIcons';
import { GROUP_TINTS, navEntryFor } from '../constants/navigation';
import { PAGE_GUIDES } from '../constants/pageGuides';
import DraftWithAiDialog from './DraftWithAiDialog.vue';
import PageGuide from './PageGuide.vue';
import SaveStatus from './SaveStatus.vue';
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
// A voice agent opens a test call here instead of a preview chat.
const {
  openPreview,
  previewKey = 'PREVIEW',
  previewIcon = 'i-lucide-message-square-text',
  sidebar,
} = inject('aiAgent', {});

// Which menu group this page sits in, for the breadcrumb and the tile's color.
const entry = computed(() => navEntryFor(route?.name));
const group = computed(() => {
  if (route?.name === 'ai_agent_deploy') return 'DEPLOY';
  return entry.value?.group ?? 'TOP';
});
const tint = computed(() => GROUP_TINTS[group.value]);
// A subpage, such as one procedure, links back to its list.
const parent = computed(() =>
  entry.value && entry.value.name !== route?.name ? entry.value : null
);
const hasBreadcrumb = computed(() => group.value !== 'TOP' || parent.value);

// The Train section Draft with AI writes on this page, if any.
const draftSection = computed(() => DRAFT_PAGES[route?.name]);
const isDrafting = ref(false);

const guide = computed(() => PAGE_GUIDES[route?.name]);
const isGuideOpen = ref(false);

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
      :class="tint"
      class="flex items-center justify-center size-9 shrink-0 rounded-lg animate-pop-in"
      aria-hidden="true"
    >
      <span :class="pageIcon" class="size-[1.125rem]" />
    </span>
    <div class="flex flex-col min-w-0">
      <nav
        v-if="hasBreadcrumb"
        :aria-label="t('AI_AGENT.HEADER.BREADCRUMB')"
        class="flex items-center gap-1 text-label-small text-n-slate-10 text-pretty"
      >
        <span v-if="group !== 'TOP'">
          {{ t(`AI_AGENT.NAV.GROUPS.${group}`) }}
        </span>
        <template v-if="parent">
          <span
            v-if="group !== 'TOP'"
            class="i-lucide-chevron-right size-3"
            aria-hidden="true"
          />
          <router-link
            :to="{ name: parent.name }"
            class="rounded transition-colors hover:text-n-slate-12 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-n-teal-9"
          >
            {{ t(`AI_AGENT.NAV.${parent.key}`) }}
          </router-link>
        </template>
      </nav>
      <h1 class="m-0 text-heading-1 text-n-slate-12 truncate">{{ title }}</h1>
    </div>
    <Label v-if="beta" :label="t('AI_AGENT.HEADER.BETA')" color="teal" compact>
      <template #icon>
        <span class="i-lucide-flask-conical size-3" aria-hidden="true" />
      </template>
    </Label>
    <div class="flex items-center gap-2 ms-auto">
      <SaveStatus />
      <slot name="actions" />
      <Button
        v-if="guide"
        :label="t('AI_AGENT.HEADER.GUIDE')"
        icon="i-lucide-circle-help"
        variant="ghost"
        color="slate"
        size="sm"
        @click="isGuideOpen = true"
      />
      <Button
        v-if="draftSection"
        :label="t('AI_AGENT.DRAFT_WITH_AI.TITLE')"
        :icon="ORIGIN_ICONS.draft"
        variant="ghost"
        color="slate"
        size="sm"
        @click="isDrafting = true"
      />
      <Button
        :label="t(`AI_AGENT.HEADER.${previewKey}`)"
        :icon="previewIcon"
        variant="ghost"
        color="slate"
        size="sm"
        @click="openPreview?.()"
      />
    </div>
    <DraftWithAiDialog
      v-if="isDrafting"
      :section="draftSection"
      @close="isDrafting = false"
    />
    <PageGuide
      v-if="isGuideOpen"
      :guide="guide"
      :title="title"
      :route-name="route.name"
      @close="isGuideOpen = false"
    />
  </header>
</template>
