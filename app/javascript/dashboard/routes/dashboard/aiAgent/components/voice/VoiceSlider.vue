<script setup>
import { computed, useId } from 'vue';
import Switch from 'dashboard/components-next/switch/Switch.vue';
import FieldLabel from '../FieldLabel.vue';

const props = defineProps({
  icon: { type: String, required: true },
  label: { type: String, required: true },
  hint: { type: String, default: '' },
  // [lowest, highest]
  range: { type: Array, required: true },
  step: { type: Number, default: 1 },
  // Turns the number into what's shown, such as "10 s".
  format: { type: Function, default: String },
  // With a number here the setting can be off, which saves as null. Turning it on starts from this.
  startAt: { type: Number, default: null },
});
const value = defineModel({ type: [Number, null], default: null });
const id = useId();
const isOptional = computed(() => props.startAt !== null);
const isOn = computed(() => value.value !== null);
</script>

<template>
  <div class="flex flex-col gap-1">
    <div class="flex items-center gap-2 min-h-6">
      <FieldLabel
        :for="id"
        :icon="icon"
        :label="label"
        :hint="hint"
        class="flex-1 !mb-0"
      />
      <output
        v-if="isOn"
        :for="id"
        class="text-label-small tabular-nums text-n-slate-11"
      >
        {{ format(value) }}
      </output>
      <Switch
        v-if="isOptional"
        color="teal"
        :model-value="isOn"
        :aria-label="label"
        @update:model-value="value = $event ? startAt : null"
      />
    </div>
    <input
      v-if="isOn"
      :id="id"
      v-model.number="value"
      type="range"
      :min="range[0]"
      :max="range[1]"
      :step="step"
      class="w-full m-0 accent-n-teal-9"
    />
  </div>
</template>
