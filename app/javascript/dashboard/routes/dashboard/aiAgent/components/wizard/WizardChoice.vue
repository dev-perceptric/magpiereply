<script setup>
// One answer in a wizard, to be placed inside a role="radiogroup".
const props = defineProps({
  title: { type: String, required: true },
  help: { type: String, default: '' },
  // A short note beside the title, such as Best to start.
  tag: { type: String, default: '' },
  icon: { type: String, default: '' },
  chosen: { type: Boolean, default: false },
  // A closed answer can still be reached by keyboard, so its reason can be read.
  locked: { type: Boolean, default: false },
});
const emit = defineEmits(['choose']);

const choose = () => !props.locked && emit('choose');
</script>

<template>
  <button
    type="button"
    role="radio"
    :aria-checked="chosen"
    :aria-disabled="locked || undefined"
    class="flex items-center w-full gap-3.5 px-3.5 py-3 text-start rounded-xl outline transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-n-teal-9"
    :class="[
      chosen
        ? 'outline-2 outline-n-teal-9 bg-n-teal-3'
        : 'outline-1 outline-n-weak bg-n-solid-1',
      locked ? 'cursor-not-allowed' : 'hover:outline-n-teal-9',
    ]"
    @click="choose"
  >
    <span
      v-if="icon"
      class="grid rounded-lg place-content-center size-9 shrink-0 bg-n-alpha-2 text-n-slate-11"
    >
      <span :class="icon" class="size-5" aria-hidden="true" />
    </span>
    <span class="flex flex-col flex-1 min-w-0 gap-0.5">
      <span class="flex flex-wrap items-center gap-2">
        <span class="text-base font-medium text-n-slate-12">{{ title }}</span>
        <span
          v-if="tag"
          class="px-2 py-0.5 rounded-full text-label-small bg-n-teal-4 text-n-teal-11"
        >
          {{ tag }}
        </span>
      </span>
      <span v-if="help" class="text-body-main text-n-slate-11 text-pretty">
        {{ help }}
      </span>
      <slot />
    </span>
    <span
      v-if="locked"
      class="i-lucide-lock size-4 shrink-0 text-n-slate-10"
      aria-hidden="true"
    />
    <span
      v-else-if="chosen"
      class="i-lucide-circle-check size-5 shrink-0 text-n-teal-9"
      aria-hidden="true"
    />
  </button>
</template>
