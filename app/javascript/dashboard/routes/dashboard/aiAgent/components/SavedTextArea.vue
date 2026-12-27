<script setup>
// A text setting that saves with its own button, which shows only once the text changed.
import { computed, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from 'dashboard/components-next/button/Button.vue';
import TextArea from 'dashboard/components-next/textarea/TextArea.vue';
import FieldLabel from './FieldLabel.vue';

const props = defineProps({
  saved: { type: String, default: '' },
  icon: { type: String, default: '' },
  label: { type: String, required: true },
  hint: { type: String, default: '' },
  placeholder: { type: String, default: '' },
  maxLength: { type: Number, required: true },
  isSaving: { type: Boolean, default: false },
});
const emit = defineEmits(['save']);
const { t } = useI18n();

const id = useId();
const text = ref(props.saved);
watch(
  () => props.saved,
  saved => {
    text.value = saved;
  }
);
const hasChanged = computed(() => text.value.trim() !== props.saved);
</script>

<template>
  <div>
    <FieldLabel :for="id" :icon="icon" :label="label" :hint="hint" />
    <TextArea
      :id="id"
      v-model="text"
      :placeholder="placeholder"
      :max-length="maxLength"
      auto-height
    />
    <Button
      v-if="hasChanged"
      color="teal"
      size="sm"
      class="mt-2"
      :label="t('AI_AGENT.CHANNELS.OPTIONS.SAVE')"
      :is-loading="isSaving"
      @click="emit('save', text.trim())"
    />
  </div>
</template>
