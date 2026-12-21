<script setup>
import { nextTick, ref } from 'vue';
import Button from 'dashboard/components-next/button/Button.vue';

// An editor that opens right where you're working, in the list, instead of in a side
// panel. It keeps the panel's shape (open, close, a title, a footer slot) so editors
// can use either.
defineProps({
  title: { type: String, default: '' },
  icon: { type: String, default: 'i-lucide-pencil' },
});
const emit = defineEmits(['close']);

const isOpen = ref(false);
const root = ref(null);

const open = async () => {
  if (isOpen.value) return;
  isOpen.value = true;
  await nextTick();
  root.value?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  root.value?.querySelector('input, textarea, select')?.focus();
};

const close = () => {
  if (!isOpen.value) return;
  isOpen.value = false;
  emit('close');
};

defineExpose({ open, close });
</script>

<template>
  <section
    v-if="isOpen"
    ref="root"
    :aria-label="title"
    class="flex flex-col rounded-xl bg-n-solid-1 outline outline-1 outline-n-teal-6 shadow-sm animate-fade-in"
    @keydown.esc.stop="close"
  >
    <header class="flex items-center gap-2 ps-4 pe-2 pt-2.5">
      <span
        class="size-4 shrink-0 text-n-teal-10"
        :class="icon"
        aria-hidden="true"
      />
      <h3
        class="flex-1 min-w-0 m-0 text-body-main font-medium text-n-slate-12 truncate"
      >
        {{ title }}
      </h3>
      <slot name="header-actions" />
      <Button
        type="button"
        variant="ghost"
        color="slate"
        size="sm"
        icon="i-lucide-x"
        :aria-label="$t('GENERAL.CLOSE')"
        @click="close"
      />
    </header>
    <div class="px-4 py-3">
      <slot />
    </div>
    <footer v-if="$slots.footer" class="px-4 pb-4">
      <slot name="footer" />
    </footer>
  </section>
</template>
