<script setup>
import { useI18n } from 'vue-i18n';
import Label from 'dashboard/components-next/label/Label.vue';
import AppLogo from './AppLogo.vue';

// Apps the team can still connect. One the installation has no keys for says so and stays closed.
defineProps({
  apps: { type: Array, required: true },
  busy: { type: String, default: '' },
});
const emit = defineEmits(['connect']);

const { t } = useI18n();
</script>

<template>
  <ul
    class="reset-base list-none grid grid-cols-1 gap-3 p-0 m-0 sm:grid-cols-2"
  >
    <li v-for="app in apps" :key="app.provider">
      <button
        type="button"
        :data-test="`connect-${app.provider}`"
        :disabled="!app.available || Boolean(busy)"
        :aria-label="t('AI_AGENT.CONNECTORS.CONNECT', { name: app.name })"
        class="flex items-center w-full gap-3 p-3 rounded-lg outline outline-1 -outline-offset-1 outline-n-weak bg-transparent text-start transition-colors duration-150 enabled:hover:bg-n-alpha-1 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-n-teal-9"
        @click="emit('connect', app)"
      >
        <AppLogo
          :app="app.provider"
          :class="{ 'opacity-60': !app.available }"
        />
        <span
          class="flex-1 min-w-0 text-body-main font-medium text-n-slate-12 truncate"
        >
          {{ app.name }}
        </span>
        <Label
          v-if="!app.available"
          :label="t('AI_AGENT_SETTINGS.APPS.NEEDS_SETUP')"
          color="amber"
          compact
        />
        <span
          v-else
          class="size-4 shrink-0 text-n-slate-10"
          :class="
            busy === app.provider
              ? 'i-lucide-loader-circle animate-spin'
              : 'i-lucide-plus'
          "
          aria-hidden="true"
        />
      </button>
    </li>
  </ul>
</template>
