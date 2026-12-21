<script setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from 'dashboard/components-next/button/Button.vue';
import Input from 'dashboard/components-next/input/Input.vue';
import Switch from 'dashboard/components-next/switch/Switch.vue';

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
const atMax = computed(() => props.items.length >= props.max);
const countLabel = computed(() =>
  Number.isFinite(props.max)
    ? t('AI_AGENT.TRAIN_LIST.COUNT', {
        count: props.items.length,
        max: props.max,
      })
    : ''
);
</script>

<template>
  <section class="flex flex-col gap-4">
    <div class="flex items-center gap-3">
      <div class="flex-1 min-w-0">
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
        class="text-label-small tabular-nums text-n-slate-11"
      >
        {{ countLabel }}
      </span>
      <Button
        color="teal"
        :label="addLabel"
        size="sm"
        :disabled="atMax"
        @click="emit('add')"
      />
    </div>

    <div
      v-if="!items.length"
      class="flex flex-col items-center gap-2 px-6 py-12 text-center rounded-xl outline outline-1 outline-n-weak bg-n-solid-1"
    >
      <span
        v-if="icon"
        class="size-8 text-n-slate-10"
        :class="icon"
        aria-hidden="true"
      />
      <h2 class="m-0 text-heading-2 text-n-slate-12">{{ emptyTitle }}</h2>
      <p class="max-w-md m-0 text-body-main text-n-slate-11">{{ emptyBody }}</p>
    </div>
    <p
      v-else-if="!shown.length"
      class="m-0 text-body-main text-n-slate-11"
      role="status"
    >
      {{ noMatchLabel || t('AI_AGENT.TRAIN_LIST.NO_MATCH') }}
    </p>
    <ul
      v-else
      class="reset-base list-none m-0 p-0 flex flex-col rounded-xl outline outline-1 outline-n-weak bg-n-solid-1 divide-y divide-n-weak"
    >
      <li
        v-for="item in shown"
        :key="item.id"
        class="flex items-center gap-3 px-4 py-3"
      >
        <div class="flex flex-col flex-1 min-w-0">
          <span class="text-body-main font-medium text-n-slate-12 truncate">
            <slot name="title" :item="item" />
          </span>
          <span class="text-label-small text-n-slate-11 truncate">
            <slot name="body" :item="item" />
          </span>
          <div class="mt-1 empty:hidden">
            <slot name="chips" :item="item" />
          </div>
        </div>
        <Switch
          color="teal"
          :model-value="item.enabled"
          :disabled="isSaving"
          :aria-label="
            t('AI_AGENT.TRAIN_LIST.ON_LABEL', {
              title: itemLabel ? itemLabel(item) : (item[itemLabelKey] ?? ''),
            })
          "
          @update:model-value="emit('toggle', item.id, $event)"
        />
        <Button
          :label="t('AI_AGENT.TRAIN_LIST.EDIT')"
          size="sm"
          variant="ghost"
          color="slate"
          @click="emit('edit', item)"
        />
        <Button
          :label="t('AI_AGENT.TRAIN_LIST.DELETE')"
          size="sm"
          variant="ghost"
          color="ruby"
          @click="emit('delete', item)"
        />
      </li>
    </ul>
  </section>
</template>
