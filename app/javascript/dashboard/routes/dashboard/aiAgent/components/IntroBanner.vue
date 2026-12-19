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
    class="flex items-start gap-4 p-5 rounded-xl bg-n-blue-2 outline outline-1 outline-n-blue-6"
  >
    <span
      v-if="icon"
      class="flex items-center justify-center rounded-full size-9 shrink-0 bg-n-blue-3 text-n-blue-11"
    >
      <span class="size-5" :class="icon" aria-hidden="true" />
    </span>
    <div class="flex flex-col flex-1 min-w-0 gap-1">
      <h2 class="m-0 text-heading-2 text-n-slate-12">{{ title }}</h2>
      <p class="m-0 text-body-para text-n-slate-11">{{ body }}</p>
    </div>
    <Button
      icon="i-lucide-x"
      variant="ghost"
      color="slate"
      size="sm"
      class="rounded-full shrink-0"
      :aria-label="t('AI_AGENT.INTRO.CLOSE')"
      @click="close"
    />
  </section>
</template>
