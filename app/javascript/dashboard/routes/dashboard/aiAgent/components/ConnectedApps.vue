<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from 'dashboard/components-next/button/Button.vue';
import Label from 'dashboard/components-next/label/Label.vue';
import { APP_STATUS, APPS_WITH_PAGE } from '../constants/connectors';
import ActionMenu from './ActionMenu.vue';
import AppLogo from './AppLogo.vue';
import ItemTable from './ItemTable.vue';

// Apps that are signed in, or whose sign-in is unfinished or broken.
const props = defineProps({
  apps: { type: Array, required: true },
  busy: { type: String, default: '' },
});
const emit = defineEmits(['connect', 'disconnect']);

const { t } = useI18n();

const lead = computed(() => [
  {
    key: 'app',
    label: t('AI_AGENT.CONNECTORS.COLUMNS.APP'),
    icon: 'i-lucide-plug',
  },
]);
const trail = computed(() => [
  {
    key: 'status',
    label: t('AI_AGENT.CONNECTORS.COLUMNS.STATUS'),
    icon: 'i-lucide-circle-dashed',
    class: 'w-44',
  },
  { key: 'actions', label: '', class: 'w-40' },
]);

const rows = computed(() =>
  props.apps.map(app => ({
    ...app,
    hasPage:
      app.status === 'connected' && APPS_WITH_PAGE.includes(app.provider),
    lookupsOn: app.lookups?.filter(lookup => lookup.enabled).length ?? 0,
  }))
);
const menu = computed(() => [
  {
    label: t('AI_AGENT_SETTINGS.APPS.DISCONNECT'),
    action: 'delete',
    icon: 'i-lucide-unplug',
  },
]);
</script>

<template>
  <ItemTable :lead="lead" :trail="trail">
    <tr
      v-for="app in rows"
      :key="app.provider"
      :data-test="`app-${app.provider}`"
      class="transition-colors duration-100 hover:bg-n-alpha-1"
    >
      <td class="px-3 py-2.5">
        <div class="flex items-center gap-3">
          <AppLogo :app="app.provider" />
          <div class="flex flex-col min-w-0">
            <router-link
              v-if="app.hasPage"
              :to="{
                name: 'ai_agent_connector_app',
                params: { provider: app.provider },
              }"
              class="w-fit font-medium text-n-slate-12 hover:underline"
            >
              {{ app.name }}
            </router-link>
            <span v-else class="font-medium text-n-slate-12">
              {{ app.name }}
            </span>
            <span
              v-if="app.hasPage"
              class="text-label-small text-n-slate-10 text-pretty"
            >
              {{ t('AI_AGENT.CONNECTORS.LOOKUPS_ON', app.lookupsOn) }}
            </span>
            <span
              v-if="app.status === 'failed' && app.error"
              class="text-label-small text-n-ruby-11 text-pretty"
            >
              {{ app.error }}
            </span>
          </div>
        </div>
      </td>
      <td class="px-3 py-2.5">
        <Label
          :label="t(`AI_AGENT_SETTINGS.APPS.${APP_STATUS[app.status].key}`)"
          :color="APP_STATUS[app.status].color"
          compact
        />
      </td>
      <td class="px-3 py-2.5">
        <div class="flex items-center justify-end gap-1">
          <Button
            v-if="app.status !== 'connected'"
            :label="t('AI_AGENT_SETTINGS.APPS.CONNECT')"
            :is-loading="busy === app.provider"
            :disabled="!app.available"
            variant="faded"
            color="slate"
            size="sm"
            @click="emit('connect', app)"
          />
          <ActionMenu
            :items="menu"
            :aria-label="t('AI_AGENT.CONNECTORS.ACTIONS', { name: app.name })"
            :disabled="busy === app.provider"
            @select="emit('disconnect', app)"
          />
        </div>
      </td>
    </tr>
  </ItemTable>
</template>
