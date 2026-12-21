<script setup>
import { computed } from 'vue';

// A list of items as a table: the leading columns, then the trailing ones.
// Rows go in the default slot.
const props = defineProps({
  // [{ key, label, hint?, class? }]
  lead: { type: Array, required: true },
  trail: { type: Array, default: () => [] },
  isEmpty: { type: Boolean, default: false },
  emptyText: { type: String, default: '' },
});

const columns = computed(() => [...props.lead, ...props.trail]);
</script>

<template>
  <!-- Open, Notion-like grid: no card, no header fill; thin row and column
  lines, light header labels with an icon each. -->
  <div class="border-y border-n-weak">
    <table
      class="w-full table-fixed border-separate border-spacing-0 text-body-main text-pretty"
    >
      <thead>
        <tr class="[&>th:last-child]:border-e-0">
          <th
            v-for="column in columns"
            :key="column.key"
            scope="col"
            class="h-9 px-3 font-normal whitespace-nowrap text-body-main text-n-slate-10 border-b border-e border-n-weak"
            :class="column.class"
          >
            <span
              class="flex items-center gap-1.5"
              :class="column.align === 'end' ? 'justify-end' : 'justify-start'"
            >
              <span
                v-if="column.icon"
                class="size-3.5 shrink-0"
                :class="column.icon"
                aria-hidden="true"
              />
              {{ column.label }}
              <span
                v-if="column.hint"
                v-tooltip.top="column.hint"
                role="img"
                tabindex="0"
                :aria-label="column.hint"
                class="i-lucide-info size-3.5 shrink-0 text-n-slate-9 cursor-help outline-none focus-visible:text-n-teal-10"
              />
            </span>
          </th>
        </tr>
      </thead>
      <tbody
        class="[&>tr:last-child>td]:border-b-0 [&>tr>td]:border-b [&>tr>td]:border-e [&>tr>td:last-child]:border-e-0 [&>tr>td]:border-n-weak"
      >
        <tr v-if="isEmpty">
          <td
            :colspan="columns.length"
            class="px-3 py-5 text-start text-body-main text-n-slate-10"
          >
            {{ emptyText }}
          </td>
        </tr>
        <slot v-else />
      </tbody>
    </table>
  </div>
</template>
