<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import Switch from 'dashboard/components-next/switch/Switch.vue';
import ActionMenu from './ActionMenu.vue';
import ItemStats from './ItemStats.vue';
import SectionTitle from './SectionTitle.vue';
import ItemTable from './ItemTable.vue';
import Button from 'dashboard/components-next/button/Button.vue';
import PolicyChips from './PolicyChips.vue';
import { POLICY_CATEGORY_ICONS } from '../constants/policyCategories';

const props = defineProps({
  category: { type: String, required: true },
  items: { type: Array, required: true },
  isSaving: { type: Boolean, default: false },
  // What the page is editing: { item, category }. The `editor` slot opens in place of
  // that policy's row, or at the top of its category for a new one.
  editing: { type: Object, default: null },
  statFor: { type: Function, default: () => undefined },
  // The New button is off at the policy limit or before the list loads.
  canAdd: { type: Boolean, default: true },
});
const emit = defineEmits(['edit', 'delete', 'toggle', 'add']);
const { t } = useI18n();

const editingNew = computed(
  () =>
    Boolean(props.editing) &&
    !props.editing.item &&
    props.editing.category === props.category
);
const editingId = computed(() => props.editing?.item?.id ?? null);

const firstLine = text => text.split('\n')[0];
const categoryTitle = computed(() =>
  t(`AI_AGENT.GUIDANCE.CATEGORIES.${props.category.toUpperCase()}.TITLE`)
);

const lead = computed(() => [
  {
    key: 'name',
    label: t('AI_AGENT.GUIDANCE.COLUMNS.NAME'),
    icon: 'i-lucide-text',
  },
]);
const trail = computed(() => [
  {
    key: 'on',
    label: t('AI_AGENT.GUIDANCE.COLUMNS.ON'),
    icon: 'i-lucide-power',
    class: 'w-24',
  },
  { key: 'menu', label: '', class: 'w-14' },
]);
// Name, three stats, On and the menu.
const COLUMN_COUNT = 6;

const menuItems = computed(() => [
  {
    label: t('AI_AGENT.GUIDANCE.EDIT'),
    action: 'edit',
    icon: 'i-lucide-pencil',
  },
  {
    label: t('AI_AGENT.GUIDANCE.DELETE'),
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
  <section class="flex flex-col gap-3">
    <SectionTitle
      :icon="POLICY_CATEGORY_ICONS[category]"
      :title="categoryTitle"
    >
      <span
        v-if="items.length"
        class="text-body-main font-normal tabular-nums text-n-slate-10 text-pretty"
      >
        {{ items.length }}
      </span>
    </SectionTitle>
    <ItemTable
      :lead="lead"
      :trail="trail"
      :is-empty="!items.length && !editingNew"
      :empty-text="t('AI_AGENT.GUIDANCE.CATEGORY_EMPTY')"
    >
      <template v-for="item in items" :key="item.id">
        <tr v-if="item.id === editingId">
          <td :colspan="COLUMN_COUNT" class="py-3">
            <slot name="editor" />
          </td>
        </tr>
        <tr
          v-else
          class="group transition-colors duration-100 hover:bg-n-alpha-1"
          :data-test="`policy-${item.id}`"
        >
          <td class="px-3 py-2.5">
            <button
              type="button"
              class="reset-base flex flex-col w-full min-w-0 gap-0.5 text-start"
              :class="{ 'opacity-50': !item.enabled }"
              @click="emit('edit', item)"
            >
              <span class="font-medium truncate text-n-slate-12">
                {{ item.title }}
              </span>
              <span class="truncate text-n-slate-11">
                {{ firstLine(item.text) }}
              </span>
              <PolicyChips :item="item" class="mt-1 empty:hidden" />
            </button>
          </td>
          <ItemStats layout="cells" :stat="statFor(item.id)" />
          <td class="px-3 py-2.5">
            <Switch
              color="teal"
              :model-value="item.enabled"
              :disabled="isSaving"
              :aria-label="
                t('AI_AGENT.GUIDANCE.ON_LABEL', { title: item.title })
              "
              @update:model-value="emit('toggle', item.id, $event)"
            />
          </td>
          <td class="px-1 py-2.5">
            <ActionMenu
              :items="menuItems"
              :aria-label="t('AI_AGENT.GUIDANCE.MORE', { title: item.title })"
              class="opacity-60 transition-opacity group-hover:opacity-100 focus-within:opacity-100"
              @select="onMenu(item, $event)"
            />
          </td>
        </tr>
      </template>
      <tr v-if="editingNew">
        <td :colspan="COLUMN_COUNT" class="py-3">
          <slot name="editor" />
        </td>
      </tr>
    </ItemTable>
    <Button
      v-if="!editingNew"
      icon="i-lucide-plus"
      :label="t('AI_AGENT.GUIDANCE.NEW')"
      :aria-label="t('AI_AGENT.GUIDANCE.NEW_IN', { category: categoryTitle })"
      variant="ghost"
      color="slate"
      size="sm"
      class="w-fit -ms-2"
      :disabled="!canAdd"
      @click="emit('add', category)"
    />
  </section>
</template>
