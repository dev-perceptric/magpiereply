<script setup>
import { ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import Input from 'dashboard/components-next/input/Input.vue';
import { MAX_AGENT_NAME } from '../constants/limits';

const props = defineProps({
  basics: { type: Object, required: true },
  isSaving: { type: Boolean, default: false },
});
const emit = defineEmits(['change']);
const { t } = useI18n();

const TONES = ['warm', 'neutral', 'formal'];
const LENGTHS = ['short', 'standard', 'long'];

const name = ref(props.basics.name);
watch(
  () => props.basics.name,
  value => {
    name.value = value;
  }
);

const commitName = () => {
  const next = name.value.trim();
  if (!next || next === props.basics.name) {
    name.value = props.basics.name;
    return;
  }
  emit('change', { name: next });
};
</script>

<template>
  <div
    class="flex flex-col gap-4 p-4 rounded-xl outline outline-1 outline-n-weak bg-n-solid-1"
  >
    <Input
      v-model="name"
      :label="t('AI_AGENT.GUIDANCE.BASICS.NAME')"
      :maxlength="MAX_AGENT_NAME"
      @blur="commitName"
      @enter="commitName"
    />
    <div
      v-for="field in [
        { key: 'tone', options: TONES },
        { key: 'length', options: LENGTHS },
      ]"
      :key="field.key"
      class="flex flex-wrap items-center gap-3"
    >
      <span class="flex-1 text-body-main text-n-slate-12 min-w-24 text-pretty">
        {{ t(`AI_AGENT.GUIDANCE.BASICS.${field.key.toUpperCase()}`) }}
      </span>
      <div
        role="group"
        :aria-label="t(`AI_AGENT.GUIDANCE.BASICS.${field.key.toUpperCase()}`)"
        class="flex rounded-md outline outline-1 outline-n-weak overflow-hidden"
        :class="{ 'opacity-60': isSaving }"
      >
        <button
          v-for="option in field.options"
          :key="option"
          type="button"
          :aria-pressed="basics[field.key] === option"
          :disabled="isSaving"
          class="w-20 h-8 text-body-main border-e border-n-weak last:border-e-0 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-n-teal-9 text-pretty"
          :class="
            basics[field.key] === option
              ? 'bg-n-teal-3 text-n-teal-11 font-medium'
              : 'bg-n-solid-1 text-n-slate-11 hover:bg-n-alpha-2'
          "
          @click="
            basics[field.key] !== option &&
              emit('change', { [field.key]: option })
          "
        >
          {{
            t(
              `AI_AGENT.GUIDANCE.BASICS.${field.key.toUpperCase()}S.${option.toUpperCase()}`
            )
          }}
        </button>
      </div>
    </div>
  </div>
</template>
