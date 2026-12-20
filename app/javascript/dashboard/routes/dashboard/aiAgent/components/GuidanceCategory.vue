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

const firstLine = text => text.split('\n')[0];
</script>

<template>
  <section class="flex flex-col gap-3">
    <header class="flex items-start justify-between gap-3">
      <div class="flex flex-col gap-0.5">
        <h2 class="text-heading-2 text-n-slate-12">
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
        size="sm"
        variant="faded"
        :disabled="!canAdd"
        @click="emit('new', category)"
      />
    </header>
    <ul
      v-if="items.length"
      class="reset-base list-none m-0 p-0 flex flex-col rounded-xl outline outline-1 outline-n-weak bg-n-solid-1 divide-y divide-n-weak"
    >
      <li
        v-for="item in items"
        :key="item.id"
        class="flex items-center gap-3 px-4 py-3"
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
