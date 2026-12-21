<script setup>
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from 'dashboard/components-next/button/Button.vue';

const props = defineProps({
  storageKey: { type: String, required: true },
  title: { type: String, required: true },
  body: { type: String, required: true },
  icon: { type: String, default: '' },
});

const { t } = useI18n();
const key = `magpie-intro-${props.storageKey}`;
const isClosed = ref(localStorage.getItem(key) === 'closed');

const close = () => {
  localStorage.setItem(key, 'closed');
  isClosed.value = true;
};
</script>

<template>
  <section
    v-if="!isClosed"
    class="flex items-start gap-3 px-4 py-3 rounded-lg bg-n-alpha-1"
  >
    <span
      v-if="icon"
      class="size-4 mt-0.5 shrink-0 text-n-teal-11"
      :class="icon"
      aria-hidden="true"
    />
    <div class="flex flex-col flex-1 min-w-0 gap-0.5">
      <h2 class="m-0 text-body-main font-medium text-n-slate-12">
        {{ title }}
      </h2>
      <p class="m-0 text-body-main text-n-slate-11">{{ body }}</p>
    </div>
    <Button
      icon="i-lucide-x"
      variant="ghost"
      color="slate"
      size="xs"
      class="shrink-0 -my-1 -me-2"
      :aria-label="t('AI_AGENT.INTRO.CLOSE')"
      @click="close"
    />
  </section>
</template>
