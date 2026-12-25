<script setup>
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { onClickOutside } from '@vueuse/core';
import DropdownMenu from 'dashboard/components-next/dropdown-menu/DropdownMenu.vue';
import { useVoiceAgents } from '../composables/useVoiceAgents';

// The agent on screen, at the top of the menu, and the way to every other one.
const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const { status, agents, load } = useVoiceAgents();

const CHAT = 'chat';
const ALL = 'all';
const root = ref(null);
const isOpen = ref(false);

const current = computed(() => route?.params?.agentId ?? CHAT);
const items = computed(() => [
  {
    label: t('AI_AGENT.AGENTS.CHAT_NAME'),
    value: CHAT,
    icon: 'i-lucide-message-square-text',
  },
  ...agents.value.map(agent => ({
    label: agent.name,
    value: String(agent.id),
    icon: 'i-lucide-phone',
  })),
]);
const shown = computed(
  () => items.value.find(item => item.value === current.value) ?? items.value[0]
);
const menuItems = computed(() => [
  ...items.value.map(item => ({
    ...item,
    action: item.value,
    isSelected: item.value === current.value,
  })),
  {
    label: t('AI_AGENT.AGENTS.ALL'),
    value: ALL,
    action: ALL,
    icon: 'i-lucide-layout-grid',
  },
]);

const pick = ({ value }) => {
  isOpen.value = false;
  if (value === current.value) return;
  if (value === ALL) router.push({ name: 'ai_agent_agents' });
  else if (value === CHAT) router.push({ name: 'ai_agent_get_started' });
  else {
    router.push({ name: 'ai_agent_voice_agent', params: { agentId: value } });
  }
};

onClickOutside(root, () => {
  isOpen.value = false;
});
onMounted(load);
</script>

<template>
  <div
    v-if="status === 'ready'"
    ref="root"
    class="relative"
    @keydown.esc="isOpen = false"
  >
    <button
      type="button"
      aria-haspopup="menu"
      :aria-expanded="isOpen"
      :aria-label="t('AI_AGENT.AGENTS.SWITCH', { name: shown.label })"
      class="flex items-center w-full gap-2.5 px-2 h-10 rounded-lg text-start text-body-main font-medium text-n-slate-12 outline outline-1 -outline-offset-1 outline-n-weak transition-colors hover:bg-n-alpha-1 focus-visible:outline-2 focus-visible:outline-n-teal-9"
      @click="isOpen = !isOpen"
    >
      <span
        class="grid place-content-center size-6 shrink-0 rounded-md bg-n-teal-3 text-n-teal-11"
        aria-hidden="true"
      >
        <span :class="shown.icon" class="size-3.5" />
      </span>
      <span class="flex-1 truncate">{{ shown.label }}</span>
      <span
        class="i-lucide-chevrons-up-down size-4 shrink-0 text-n-slate-10"
        aria-hidden="true"
      />
    </button>
    <DropdownMenu
      v-if="isOpen"
      :menu-items="menuItems"
      class="start-0 mt-1 top-full w-full animate-fade-in"
      @action="pick"
    />
  </div>
</template>
