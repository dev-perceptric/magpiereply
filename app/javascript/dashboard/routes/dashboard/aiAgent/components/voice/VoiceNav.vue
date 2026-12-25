<script setup>
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import {
  ACTIVE_LINK_CLASSES,
  GROUPS,
  GROUP_ICON_COLORS,
  LINK_CLASSES,
  VOICE_PAGES,
} from '../../constants/navigation';

defineProps({
  // The sidebar as a narrow rail: icons only.
  collapsed: { type: Boolean, default: false },
});

const { t } = useI18n();
const route = useRoute();

const NAV_GROUPS = [
  { key: 'TOP' },
  ...GROUPS.map(({ key, icon }) => ({ key, icon })),
]
  .map(group => ({
    ...group,
    pages: VOICE_PAGES.filter(page => page.group === group.key),
  }))
  .filter(group => group.pages.length);

const isCurrent = page =>
  page.name === route.name || Boolean(page.subpages?.includes(route.name));
</script>

<template>
  <nav :aria-label="t('AI_AGENT.NAV.LABEL')" class="flex flex-col gap-0.5">
    <div
      v-for="group in NAV_GROUPS"
      :key="group.key"
      class="flex flex-col gap-0.5"
    >
      <h2
        v-if="group.icon && !collapsed"
        class="flex items-center gap-2.5 px-2 h-7 m-0 mt-5 text-label-small text-n-slate-10"
      >
        <span :class="group.icon" class="size-4 shrink-0" aria-hidden="true" />
        {{ t(`AI_AGENT.NAV.GROUPS.${group.key}`) }}
      </h2>
      <ul
        class="reset-base list-none flex flex-col gap-0.5"
        :class="{ 'ms-3': group.icon && !collapsed }"
      >
        <li v-for="page in group.pages" :key="page.name">
          <router-link
            :to="{ name: page.name }"
            :class="[LINK_CLASSES, isCurrent(page) && ACTIVE_LINK_CLASSES]"
            :aria-current="isCurrent(page) ? 'page' : undefined"
          >
            <span
              :class="[
                page.icon,
                isCurrent(page) && GROUP_ICON_COLORS[group.key],
              ]"
              class="size-4 shrink-0"
              aria-hidden="true"
            />
            <span
              class="flex-1 whitespace-nowrap"
              :class="{ 'lg:sr-only': collapsed }"
            >
              {{ t(`AI_AGENT.NAV.${page.key}`) }}
            </span>
          </router-link>
        </li>
      </ul>
    </div>
  </nav>
</template>
