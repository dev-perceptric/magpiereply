<script setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { vOnClickOutside } from '@vueuse/components';
import Button from 'dashboard/components-next/button/Button.vue';
import DropdownMenu from 'dashboard/components-next/dropdown-menu/DropdownMenu.vue';
import Input from 'dashboard/components-next/input/Input.vue';
import Select from 'dashboard/components-next/select/Select.vue';
import Switch from 'dashboard/components-next/switch/Switch.vue';
import { isSignInMessage } from '../constants/imports';

const props = defineProps({
  sources: { type: Array, required: true },
  portals: { type: Array, required: true },
});
const emit = defineEmits([
  'toggle',
  'read',
  'edit',
  'picks',
  'reconnect',
  'delete',
]);
const { t } = useI18n();

const TYPES = [
  'portal',
  'website',
  'file',
  'snippet',
  'shopify',
  'zendesk',
  'intercom',
  'notion',
  'confluence',
];
const READABLE_AGAIN = [
  'website',
  'shopify',
  'zendesk',
  'intercom',
  'notion',
  'confluence',
];
const PICKABLE = ['notion', 'confluence'];

const search = ref('');
const typeFilter = ref('all');
const openMenu = ref('');

const typeLabel = type =>
  t(`AI_AGENT.CONTENT.SOURCES.TYPES.${type.toUpperCase()}`);
const typeOptions = computed(() =>
  ['all', ...TYPES].map(value => ({ value, label: typeLabel(value) }))
);

const statusText = source => {
  if (source.status === 'reading') return t('AI_AGENT.CONTENT.SOURCES.READING');
  if (source.status === 'failed') {
    return source.error
      ? t('AI_AGENT.CONTENT.SOURCES.FAILED', { error: source.error })
      : t('AI_AGENT.CONTENT.SOURCES.FAILED_UNKNOWN');
  }
  if (source.kind === 'snippet')
    return t('AI_AGENT.CONTENT.SOURCES.READY_SHORT');
  if (source.found > source.pages) {
    return t('AI_AGENT.CONTENT.IMPORT.COUNT', {
      pages: source.pages,
      found: source.found,
    });
  }
  return t('AI_AGENT.CONTENT.SOURCES.READY', { n: source.pages }, source.pages);
};

// A lost sign-in can be fixed from the row.
const needsSignIn = source =>
  !!source.provider &&
  source.status === 'failed' &&
  isSignInMessage(source.error);

// Help centers first, one per portal, then the other sources in the order given.
const rows = computed(() => [
  ...props.portals.map(portal => ({
    key: `portal-${portal.slug}`,
    type: 'portal',
    title: portal.name,
    status: t(
      'AI_AGENT.CONTENT.SOURCES.PORTAL_ARTICLES',
      { n: portal.articles },
      portal.articles
    ),
    failed: false,
    use: portal.use_for_magpie,
    record: portal,
  })),
  ...props.sources.map(source => ({
    key: `source-${source.id}`,
    type: source.kind,
    title: source.title || source.name,
    status: statusText(source),
    failed: source.status === 'failed',
    use: source.use_for_magpie,
    record: source,
  })),
]);

const liveCount = computed(() => rows.value.filter(row => row.use).length);
const offCount = computed(() => rows.value.length - liveCount.value);
const visibleRows = computed(() => {
  const query = search.value.trim().toLowerCase();
  return rows.value.filter(
    row =>
      (typeFilter.value === 'all' || row.type === typeFilter.value) &&
      row.title.toLowerCase().includes(query)
  );
});

const menuItems = row => {
  const items = [];
  if (READABLE_AGAIN.includes(row.type) && row.record.status !== 'reading') {
    items.push({
      label: t('AI_AGENT.CONTENT.SOURCES.READ_AGAIN'),
      action: 'read',
      value: 'read',
      icon: 'i-lucide-refresh-cw',
    });
  }
  if (PICKABLE.includes(row.type)) {
    items.push({
      label: t('AI_AGENT.CONTENT.IMPORT.EDIT_PICKS'),
      action: 'picks',
      value: 'picks',
      icon: 'i-lucide-list-checks',
    });
  }
  if (row.type === 'snippet') {
    items.push({
      label: t('AI_AGENT.CONTENT.SOURCES.EDIT'),
      action: 'edit',
      value: 'edit',
      icon: 'i-lucide-pencil',
    });
  }
  items.push({
    label: t('AI_AGENT.CONTENT.SOURCES.DELETE'),
    action: 'delete',
    value: 'delete',
    icon: 'i-lucide-trash-2',
  });
  return items;
};

const toggleMenu = key => {
  openMenu.value = openMenu.value === key ? '' : key;
};
const runAction = (row, { action }) => {
  openMenu.value = '';
  if (action === 'read') emit('read', row.record);
  else if (action === 'edit') emit('edit', row.record);
  else if (action === 'picks') emit('picks', row.record);
  else emit('delete', row.record);
};
</script>

<template>
  <section class="flex flex-col gap-3">
    <header class="flex flex-col gap-0.5">
      <h2 class="text-heading-2 text-n-slate-12">
        {{ t('AI_AGENT.CONTENT.SOURCES.TITLE') }}
      </h2>
      <p class="mb-0 text-body-main text-n-slate-11">
        {{
          t('AI_AGENT.CONTENT.SOURCES.SUMMARY', {
            live: liveCount,
            off: offCount,
          })
        }}
      </p>
    </header>
    <div class="flex items-center gap-2">
      <Input
        v-model="search"
        type="search"
        class="flex-1"
        :aria-label="t('AI_AGENT.CONTENT.SOURCES.SEARCH')"
        :placeholder="t('AI_AGENT.CONTENT.SOURCES.SEARCH')"
      />
      <Select
        v-model="typeFilter"
        :options="typeOptions"
        :aria-label="t('AI_AGENT.CONTENT.SOURCES.COLUMNS.TYPE')"
      />
    </div>
    <p v-if="!rows.length" class="mb-0 text-body-main text-n-slate-10">
      {{ t('AI_AGENT.CONTENT.SOURCES.EMPTY') }}
    </p>
    <p
      v-else-if="!visibleRows.length"
      class="mb-0 text-body-main text-n-slate-10"
    >
      {{ t('AI_AGENT.CONTENT.SOURCES.NO_MATCH') }}
    </p>
    <div
      v-else
      class="rounded-xl outline outline-1 outline-n-weak bg-n-solid-1 overflow-x-auto"
    >
      <table class="w-full text-start text-body-main">
        <thead>
          <tr class="text-label-small text-n-slate-11">
            <th class="px-4 py-2 font-medium text-start">
              {{ t('AI_AGENT.CONTENT.SOURCES.COLUMNS.TITLE') }}
            </th>
            <th class="px-4 py-2 font-medium text-start">
              {{ t('AI_AGENT.CONTENT.SOURCES.COLUMNS.TYPE') }}
            </th>
            <th class="px-4 py-2 font-medium text-start">
              {{ t('AI_AGENT.CONTENT.SOURCES.COLUMNS.STATUS') }}
            </th>
            <th class="px-4 py-2 font-medium text-start">
              {{ t('AI_AGENT.CONTENT.SOURCES.COLUMNS.USE') }}
            </th>
            <th class="px-4 py-2" />
          </tr>
        </thead>
        <tbody class="divide-y divide-n-weak">
          <tr v-for="row in visibleRows" :key="row.key">
            <td class="px-4 py-3 text-n-slate-12 font-medium break-all">
              {{ row.title }}
            </td>
            <td class="px-4 py-3 text-n-slate-11">
              {{ typeLabel(row.type) }}
            </td>
            <td
              class="px-4 py-3"
              :class="row.failed ? 'text-n-ruby-11' : 'text-n-slate-11'"
            >
              <div class="flex flex-wrap items-center gap-2">
                <span>{{ row.status }}</span>
                <Button
                  v-if="needsSignIn(row.record)"
                  :label="t('AI_AGENT.CONTENT.IMPORT.RECONNECT')"
                  size="xs"
                  color="slate"
                  @click="emit('reconnect', row.record)"
                />
              </div>
            </td>
            <td class="px-4 py-3">
              <Switch
                :model-value="row.use"
                :aria-label="
                  t('AI_AGENT.CONTENT.SOURCES.USE_LABEL', { title: row.title })
                "
                @update:model-value="
                  emit('toggle', row.record, row.type, $event)
                "
              />
            </td>
            <td class="px-4 py-3">
              <div
                v-if="row.type !== 'portal'"
                v-on-click-outside="() => (openMenu = '')"
                class="relative flex justify-end"
              >
                <Button
                  icon="i-lucide-ellipsis"
                  size="sm"
                  variant="ghost"
                  color="slate"
                  :aria-label="
                    t('AI_AGENT.CONTENT.SOURCES.ACTIONS', { title: row.title })
                  "
                  @click="toggleMenu(row.key)"
                />
                <DropdownMenu
                  v-if="openMenu === row.key"
                  :menu-items="menuItems(row)"
                  class="mt-1 end-0 top-full"
                  @action="runAction(row, $event)"
                />
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
