<script setup>
import { useI18n } from 'vue-i18n';
import Button from 'dashboard/components-next/button/Button.vue';
import Switch from 'dashboard/components-next/switch/Switch.vue';
import ItemStats from './ItemStats.vue';
import PolicyChips from './PolicyChips.vue';

defineProps({
  category: { type: String, required: true },
  items: { type: Array, required: true },
  canAdd: { type: Boolean, default: true },
  isSaving: { type: Boolean, default: false },
  statFor: { type: Function, default: () => undefined },
});
const emit = defineEmits(['new', 'edit', 'delete', 'toggle']);
const { t } = useI18n();

const CATEGORY_ICONS = {
  communication_style: 'i-lucide-message-circle',
  clarification: 'i-lucide-circle-help',
  content_sources: 'i-lucide-library',
  spam: 'i-lucide-shield-alert',
  other: 'i-lucide-ellipsis',
};

const firstLine = text => text.split('\n')[0];
</script>

<template>
  <section class="flex flex-col gap-3">
    <header class="flex items-start justify-between gap-3">
      <span
        :class="CATEGORY_ICONS[category]"
        class="size-4 mt-0.5 shrink-0 text-n-slate-10"
        aria-hidden="true"
      />
      <div class="flex flex-col flex-1 min-w-0 gap-0.5">
        <h2 class="m-0 text-body-main font-medium text-n-slate-12">
          {{
            t(`AI_AGENT.GUIDANCE.CATEGORIES.${category.toUpperCase()}.TITLE`)
          }}
        </h2>
        <p class="mb-0 text-body-main text-n-slate-11">
          {{
            t(
              `AI_AGENT.GUIDANCE.CATEGORIES.${category.toUpperCase()}.DESCRIPTION`
            )
          }}
        </p>
      </div>
      <Button
        :label="t('AI_AGENT.GUIDANCE.NEW')"
        icon="i-lucide-plus"
        size="sm"
        variant="ghost"
        color="slate"
        :disabled="!canAdd"
        @click="emit('new', category)"
      />
    </header>
    <ul
      v-if="items.length"
      class="reset-base list-none m-0 p-0 flex flex-col divide-y divide-n-weak border-y border-n-weak"
    >
      <li
        v-for="item in items"
        :key="item.id"
        class="flex items-center gap-3 px-2 py-2.5 transition-colors hover:bg-n-alpha-1"
      >
        <div class="flex flex-col flex-1 min-w-0">
          <span class="text-body-main font-medium text-n-slate-12 truncate">
            {{ item.title }}
          </span>
          <span class="text-label-small text-n-slate-11 truncate">
            {{ firstLine(item.text) }}
          </span>
          <PolicyChips :item="item" class="mt-1" />
          <ItemStats :stat="statFor(item.id)" layout="line" />
        </div>
        <Switch
          color="teal"
          :model-value="item.enabled"
          :disabled="isSaving"
          :aria-label="t('AI_AGENT.GUIDANCE.ON_LABEL', { title: item.title })"
          @update:model-value="emit('toggle', item.id, $event)"
        />
        <Button
          :label="t('AI_AGENT.GUIDANCE.EDIT')"
          size="sm"
          variant="ghost"
          color="slate"
          @click="emit('edit', item)"
        />
        <Button
          :label="t('AI_AGENT.GUIDANCE.DELETE')"
          size="sm"
          variant="ghost"
          color="ruby"
          @click="emit('delete', item)"
        />
      </li>
    </ul>
  </section>
</template>
