<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import Switch from 'dashboard/components-next/switch/Switch.vue';
import ActionMenu from './ActionMenu.vue';
import ItemStats from './ItemStats.vue';
import SectionTitle from './SectionTitle.vue';
import SectionBranch from './SectionBranch.vue';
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
});
const emit = defineEmits(['edit', 'delete', 'toggle']);
const { t } = useI18n();

const editingNew = computed(
  () =>
    Boolean(props.editing) &&
    !props.editing.item &&
    props.editing.category === props.category
);
const editingId = computed(() => props.editing?.item?.id ?? null);

const firstLine = text => text.split('\n')[0];
// Usage numbers only show once a policy has been used, so new policies stay clean.
const hasUsage = stat => Boolean(stat?.used);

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
  <section class="flex flex-col gap-2">
    <SectionTitle
      :icon="POLICY_CATEGORY_ICONS[category]"
      :title="t(`AI_AGENT.GUIDANCE.CATEGORIES.${category.toUpperCase()}.TITLE`)"
    >
      <span class="text-body-main font-normal tabular-nums text-n-slate-10">
        {{ items.length }}
      </span>
    </SectionTitle>
    <SectionBranch>
      <slot v-if="editingNew" name="editor" />
      <ul class="reset-base list-none m-0 p-0 flex flex-col empty:hidden">
        <template v-for="item in items" :key="item.id">
          <li v-if="item.id === editingId" class="py-2">
            <slot name="editor" />
          </li>
          <li
            v-else
            class="group flex items-center gap-3 -mx-3 px-3 py-3 rounded-lg transition-colors hover:bg-n-alpha-1"
          >
            <button
              type="button"
              class="reset-base flex flex-col flex-1 min-w-0 gap-0.5 text-start"
              :class="{ 'opacity-50': !item.enabled }"
              @click="emit('edit', item)"
            >
              <span class="text-body-main font-medium text-n-slate-12 truncate">
                {{ item.title }}
              </span>
              <span class="text-label-small text-n-slate-10 truncate">
                {{ firstLine(item.text) }}
              </span>
              <PolicyChips :item="item" class="mt-1 empty:hidden" />
              <ItemStats
                v-if="hasUsage(statFor(item.id))"
                :stat="statFor(item.id)"
                layout="line"
              />
            </button>
            <Switch
              color="teal"
              :model-value="item.enabled"
              :disabled="isSaving"
              :aria-label="
                t('AI_AGENT.GUIDANCE.ON_LABEL', { title: item.title })
              "
              @update:model-value="emit('toggle', item.id, $event)"
            />
            <ActionMenu
              :items="menuItems"
              :aria-label="t('AI_AGENT.GUIDANCE.MORE', { title: item.title })"
              class="opacity-60 transition-opacity group-hover:opacity-100 focus-within:opacity-100"
              @select="onMenu(item, $event)"
            />
          </li>
        </template>
      </ul>
    </SectionBranch>
  </section>
</template>
