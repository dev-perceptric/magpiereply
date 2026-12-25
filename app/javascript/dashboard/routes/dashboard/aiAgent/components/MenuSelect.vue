<script setup>
// A dropdown in the MagpieReply menu style, in place of the browser's own
// select. It takes the same options and groups as components-next Select.
import { computed, nextTick, ref, useId } from 'vue';
import { onClickOutside } from '@vueuse/core';

const props = defineProps({
  options: { type: Array, default: () => [] },
  groups: { type: Array, default: () => [] },
  placeholder: { type: String, default: '' },
  disabled: { type: Boolean, default: false },
  error: { type: String, default: '' },
  ariaLabel: { type: String, default: '' },
  // Names the dropdown for tests and labels when there is no aria-label.
  name: { type: String, default: '' },
  id: { type: String, default: '' },
  // Stretch to the parent's width.
  block: { type: Boolean, default: false },
  // As tall as a text field, for a form where the two sit side by side.
  tall: { type: Boolean, default: false },
});

const emit = defineEmits(['change']);

const modelValue = defineModel({
  type: [String, Number, Boolean, null],
  default: '',
});

const root = ref(null);
const list = ref(null);
const isOpen = ref(false);
const active = ref(-1);
const listId = useId();

const sections = computed(() =>
  props.groups.length ? props.groups : [{ label: '', options: props.options }]
);
const flat = computed(() => sections.value.flatMap(group => group.options));
const selected = computed(() =>
  flat.value.find(option => option.value === modelValue.value)
);
const shownLabel = computed(() => selected.value?.label ?? props.placeholder);

const close = () => {
  isOpen.value = false;
};

const scrollToActive = () => {
  nextTick(() => {
    list.value
      ?.querySelector('[data-active="true"]')
      ?.scrollIntoView?.({ block: 'nearest' });
  });
};

const open = () => {
  if (props.disabled) return;
  isOpen.value = true;
  active.value = Math.max(flat.value.indexOf(selected.value), 0);
  scrollToActive();
};

const toggle = () => {
  if (isOpen.value) close();
  else open();
};

const choose = option => {
  if (option.disabled) return;
  close();
  if (option.value === modelValue.value) return;
  modelValue.value = option.value;
  emit('change', option.value);
};

const move = step => {
  if (!isOpen.value) {
    open();
    return;
  }
  const count = flat.value.length;
  let next = active.value;
  for (let tries = 0; tries < count; tries += 1) {
    next = (next + step + count) % count;
    if (!flat.value[next].disabled) break;
  }
  active.value = next;
  scrollToActive();
};

const pickActive = () => {
  if (!isOpen.value) {
    open();
    return;
  }
  const option = flat.value[active.value];
  if (option) choose(option);
};

onClickOutside(root, close);
</script>

<template>
  <div
    ref="root"
    class="relative"
    :class="block ? 'w-full' : 'w-fit'"
    :data-select="ariaLabel || name"
    :data-value="String(modelValue ?? '')"
    @keydown.esc.stop="close"
  >
    <button
      :id="id || undefined"
      type="button"
      :name="name || undefined"
      :disabled="disabled"
      :aria-label="ariaLabel || undefined"
      aria-haspopup="listbox"
      :aria-expanded="isOpen"
      :aria-controls="listId"
      class="flex items-center justify-between w-full gap-2 ps-3 pe-2 min-w-24 rounded-lg border-0 outline outline-1 -outline-offset-1 bg-n-alpha-1 text-body-main text-start transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-n-teal-9 text-pretty"
      :class="[
        tall ? 'h-10' : 'h-9',
        disabled
          ? 'opacity-60 cursor-not-allowed outline-n-weak'
          : 'cursor-pointer hover:bg-n-alpha-2',
        error ? 'outline-n-ruby-9' : !disabled && 'outline-n-weak',
        isOpen && !error ? '!outline-n-teal-8' : '',
      ]"
      @click="toggle"
      @keydown.down.prevent="move(1)"
      @keydown.up.prevent="move(-1)"
      @keydown.enter.prevent="pickActive"
      @keydown.space.prevent="pickActive"
      @keydown.tab="close"
    >
      <span class="flex items-center gap-2 min-w-0">
        <span
          v-if="selected?.icon"
          :class="selected.icon"
          class="size-4 shrink-0"
          aria-hidden="true"
        />
        <span
          class="truncate"
          :class="selected ? 'text-n-slate-12' : 'text-n-slate-10'"
        >
          {{ shownLabel }}
        </span>
      </span>
      <span
        class="i-lucide-chevron-down size-4 shrink-0 text-n-slate-11 transition-transform duration-150"
        :class="{ 'rotate-180': isOpen }"
        aria-hidden="true"
      />
    </button>
    <ul
      v-if="isOpen"
      :id="listId"
      ref="list"
      role="listbox"
      :aria-label="ariaLabel || name || undefined"
      class="reset-base absolute z-50 top-full start-0 mt-1 min-w-full w-max max-w-80 max-h-72 overflow-y-auto p-1 m-0 list-none rounded-xl bg-n-alpha-3 backdrop-blur-[100px] border border-n-weak shadow-lg animate-fade-in"
    >
      <template v-for="(group, g) in sections" :key="group.label || g">
        <li
          v-if="group.label"
          role="presentation"
          class="px-2 pt-2 pb-1 text-label-small font-medium text-n-slate-10 text-pretty"
        >
          {{ group.label }}
        </li>
        <li
          v-for="option in group.options"
          :key="String(option.value)"
          role="option"
          :aria-selected="option.value === modelValue"
          :aria-disabled="option.disabled || undefined"
          :data-value="String(option.value)"
          :data-active="flat.indexOf(option) === active"
          class="flex items-center gap-2 h-8 px-2 rounded-lg text-body-main whitespace-nowrap select-none"
          :class="[
            option.disabled
              ? 'text-n-slate-9 cursor-not-allowed'
              : 'text-n-slate-12 cursor-pointer',
            flat.indexOf(option) === active && !option.disabled
              ? 'bg-n-alpha-2'
              : '',
          ]"
          @mouseenter="active = flat.indexOf(option)"
          @mousedown.prevent
          @click="choose(option)"
        >
          <span
            v-if="option.icon"
            :class="option.icon"
            class="size-4 shrink-0"
            aria-hidden="true"
          />
          <span class="flex-1">{{ option.label }}</span>
          <span
            class="i-lucide-check size-4 shrink-0 text-n-teal-11"
            :class="{ invisible: option.value !== modelValue }"
            aria-hidden="true"
          />
        </li>
      </template>
    </ul>
  </div>
</template>
