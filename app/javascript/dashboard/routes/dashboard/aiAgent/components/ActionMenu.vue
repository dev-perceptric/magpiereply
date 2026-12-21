<script setup>
import { ref } from 'vue';
import { onClickOutside } from '@vueuse/core';
import Button from 'dashboard/components-next/button/Button.vue';
import DropdownMenu from 'dashboard/components-next/dropdown-menu/DropdownMenu.vue';

// A button that opens a short menu. Each item is { label, action, icon }; an item with
// action 'delete' shows in red. Picking one emits `select` with its action.
defineProps({
  items: { type: Array, required: true },
  // With no label the button shows only its icon, such as the row menu's ellipsis.
  label: { type: String, default: '' },
  icon: { type: String, default: 'i-lucide-ellipsis' },
  ariaLabel: { type: String, default: '' },
  variant: { type: String, default: 'ghost' },
  color: { type: String, default: 'slate' },
  size: { type: String, default: 'sm' },
  disabled: { type: Boolean, default: false },
  // Where the menu sits under the button; it lines up with the button's end by default.
  menuClass: { type: String, default: 'end-0' },
});

const emit = defineEmits(['select']);
const isOpen = ref(false);
const root = ref(null);

const close = () => {
  isOpen.value = false;
};

const toggle = () => {
  isOpen.value = !isOpen.value;
};

onClickOutside(root, close);

const pick = ({ action }) => {
  close();
  emit('select', action);
};
</script>

<template>
  <div ref="root" class="relative" @keydown.esc="close">
    <Button
      :label="label || undefined"
      :icon="icon"
      :aria-label="ariaLabel || label"
      :aria-expanded="isOpen"
      aria-haspopup="menu"
      :variant="variant"
      :color="color"
      :size="size"
      :disabled="disabled"
      @click="toggle"
    />
    <DropdownMenu
      v-if="isOpen"
      :menu-items="items"
      class="mt-1 top-full min-w-44 animate-fade-in"
      :class="menuClass"
      @action="pick"
    />
  </div>
</template>
