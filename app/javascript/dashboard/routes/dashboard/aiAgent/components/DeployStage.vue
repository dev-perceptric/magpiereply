<script setup>
import Label from 'dashboard/components-next/label/Label.vue';

defineProps({
  icon: { type: String, default: '' },
  tone: {
    type: String,
    default: 'slate',
    validator: value => ['amber', 'slate', 'teal'].includes(value),
  },
  title: { type: String, required: true },
  // Each row is { label, value, icon?, to?, warning? }; rows with `to` are links.
  rows: { type: Array, default: () => [] },
});

const emit = defineEmits(['select']);

const TONE_CLASSES = {
  amber: 'bg-n-amber-3 text-n-amber-11',
  slate: 'bg-n-alpha-2 text-n-slate-11',
  teal: 'bg-n-teal-3 text-n-teal-11',
};

const ROW_CLASSES =
  'flex items-center gap-3 w-full px-4 py-3 text-start bg-transparent border-0 hover:bg-n-alpha-1 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-n-teal-9';
</script>

<template>
  <section
    class="flex flex-col rounded-xl outline outline-1 outline-n-weak bg-n-solid-1"
  >
    <header class="flex items-center gap-3 px-4 py-3 border-b border-n-weak">
      <span
        class="flex items-center justify-center rounded-full size-8 shrink-0"
        :class="TONE_CLASSES[tone]"
      >
        <span v-if="icon" class="size-4" :class="icon" aria-hidden="true" />
      </span>
      <h2 class="m-0 text-heading-2 text-n-slate-12">{{ title }}</h2>
    </header>
    <ul class="reset-base list-none flex flex-col divide-y divide-n-weak">
      <li v-for="row in rows" :key="row.label">
        <component
          :is="row.to ? 'router-link' : 'button'"
          v-bind="row.to ? { to: row.to } : { type: 'button' }"
          :class="ROW_CLASSES"
          @click="!row.to && emit('select', row)"
        >
          <span
            v-if="row.icon"
            class="size-4 shrink-0 text-n-slate-10"
            :class="row.icon"
            aria-hidden="true"
          />
          <span class="text-body-main text-n-slate-12 shrink-0 text-pretty">
            {{ row.label }}
          </span>
          <Label v-if="row.warning" :label="row.warning" color="amber" compact>
            <template #icon>
              <span class="i-lucide-circle-alert size-3" aria-hidden="true" />
            </template>
          </Label>
          <span
            v-else
            class="flex-1 min-w-0 text-body-main text-n-slate-11 truncate text-end"
          >
            {{ row.value }}
          </span>
          <span
            class="i-lucide-chevron-right size-4 shrink-0 text-n-slate-10 rtl:rotate-180"
            :class="{ 'ms-auto': row.warning }"
            aria-hidden="true"
          />
        </component>
      </li>
    </ul>
  </section>
</template>
