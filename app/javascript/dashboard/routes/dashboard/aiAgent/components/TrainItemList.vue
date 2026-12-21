<script setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from 'dashboard/components-next/button/Button.vue';
import Input from 'dashboard/components-next/input/Input.vue';
import Switch from 'dashboard/components-next/switch/Switch.vue';
import ActionMenu from './ActionMenu.vue';
import { COUNT_FROM_SHARE } from '../constants/limits';

const props = defineProps({
  items: { type: Array, default: () => [] },
  // Item fields the search box looks in.
  searchKeys: { type: Array, default: () => [] },
  icon: { type: String, default: '' },
  emptyTitle: { type: String, default: '' },
  emptyBody: { type: String, default: '' },
  addLabel: { type: String, required: true },
  // The item field that names it in the switch label.
  itemLabelKey: { type: String, default: 'title' },
  // Optional: builds the switch label from the item, for long text.
  itemLabel: { type: Function, default: null },
  searchLabel: { type: String, default: '' },
  noMatchLabel: { type: String, default: '' },
  max: { type: Number, default: Infinity },
  isSaving: { type: Boolean, default: false },
  // What the page is editing: { item } with item null for a new one, or null. The
  // `editor` slot opens in place of that row, or at the top for a new item.
  editing: { type: Object, default: null },
});
const emit = defineEmits(['add', 'edit', 'toggle', 'delete']);
const { t } = useI18n();

const search = ref('');
const shown = computed(() => {
  const query = search.value.trim().toLowerCase();
  if (!query) return props.items;
  return props.items.filter(item =>
    props.searchKeys.some(key =>
      String(item[key] ?? '')
        .toLowerCase()
        .includes(query)
    )
  );
});
// Search only helps once the list is long, and the count only matters near the limit.
const SEARCH_FROM = 8;
const hasSearch = computed(() => props.items.length >= SEARCH_FROM);
const atMax = computed(() => props.items.length >= props.max);
const editingNew = computed(() =>
  Boolean(props.editing && !props.editing.item)
);
const editingId = computed(() => props.editing?.item?.id ?? null);
const countLabel = computed(() =>
  Number.isFinite(props.max) &&
  props.items.length >= props.max * COUNT_FROM_SHARE
    ? t('AI_AGENT.TRAIN_LIST.COUNT', {
        count: props.items.length,
        max: props.max,
      })
    : ''
);
const nameOf = item =>
  props.itemLabel ? props.itemLabel(item) : (item[props.itemLabelKey] ?? '');
const menuItems = computed(() => [
  {
    label: t('AI_AGENT.TRAIN_LIST.EDIT'),
    action: 'edit',
    icon: 'i-lucide-pencil',
  },
  {
    label: t('AI_AGENT.TRAIN_LIST.DELETE'),
    action: 'delete',
    icon: 'i-lucide-trash-2',
  },
]);
const onMenu = (item, action) => {
  if (action === 'edit') emit('edit', item);
  else emit('delete', item);
};
</script>

<template>
  <section class="flex flex-col gap-5">
    <div v-if="items.length" class="flex items-center justify-end gap-3">
      <div v-if="hasSearch" class="flex-1 min-w-0">
        <Input
          v-model="search"
          type="search"
          size="sm"
          :aria-label="searchLabel || t('AI_AGENT.TRAIN_LIST.SEARCH')"
          :placeholder="searchLabel || t('AI_AGENT.TRAIN_LIST.SEARCH')"
        />
      </div>
      <span
        v-if="countLabel"
        class="text-label-small tabular-nums text-n-slate-10 text-pretty"
      >
        {{ countLabel }}
      </span>
      <Button
        color="teal"
        icon="i-lucide-plus"
        :label="addLabel"
        size="sm"
        :disabled="atMax || editingNew"
        @click="emit('add')"
      />
    </div>

    <slot v-if="editingNew" name="editor" />

    <div
      v-if="!items.length && !editingNew"
      class="flex flex-col items-center gap-2 px-6 py-16 text-center"
    >
      <span
        v-if="icon"
        class="size-8 mb-1 text-n-slate-8"
        :class="icon"
        aria-hidden="true"
      />
      <h2 class="m-0 text-body-main font-medium text-n-slate-12 text-pretty">
        {{ emptyTitle }}
      </h2>
      <p class="max-w-md m-0 text-body-main text-n-slate-10 text-balance">
        {{ emptyBody }}
      </p>
      <Button
        color="teal"
        icon="i-lucide-plus"
        :label="addLabel"
        size="sm"
        class="mt-3"
        @click="emit('add')"
      />
    </div>
    <p
      v-else-if="items.length && !shown.length"
      class="m-0 text-body-main text-n-slate-11 text-pretty"
      role="status"
    >
      {{ noMatchLabel || t('AI_AGENT.TRAIN_LIST.NO_MATCH') }}
    </p>
    <ul
      v-else-if="items.length"
      class="reset-base list-none m-0 p-0 flex flex-col divide-y divide-n-weak"
    >
      <template v-for="item in shown" :key="item.id">
        <li v-if="item.id === editingId" class="py-3">
          <slot name="editor" />
        </li>
        <li
          v-else
          class="group flex items-center gap-3 -mx-3 px-3 py-3.5 rounded-lg transition-colors hover:bg-n-alpha-1"
        >
          <button
            type="button"
            class="reset-base flex flex-col flex-1 min-w-0 gap-0.5 text-start"
            :class="{ 'opacity-50': !item.enabled }"
            @click="emit('edit', item)"
          >
            <span class="text-body-main font-medium text-n-slate-12 truncate">
              <slot name="title" :item="item" />
            </span>
            <span
              class="text-label-small text-n-slate-10 truncate empty:hidden"
            >
              <slot name="body" :item="item" />
            </span>
            <span class="mt-1 empty:hidden">
              <slot name="chips" :item="item" />
            </span>
          </button>
          <Switch
            color="teal"
            :model-value="item.enabled"
            :disabled="isSaving"
            :aria-label="
              t('AI_AGENT.TRAIN_LIST.ON_LABEL', { title: nameOf(item) })
            "
            @update:model-value="emit('toggle', item.id, $event)"
          />
          <ActionMenu
            :items="menuItems"
            :aria-label="t('AI_AGENT.TRAIN_LIST.MORE', { title: nameOf(item) })"
            class="opacity-60 transition-opacity group-hover:opacity-100 focus-within:opacity-100"
            @select="onMenu(item, $event)"
          />
        </li>
      </template>
    </ul>
  </section>
</template>
