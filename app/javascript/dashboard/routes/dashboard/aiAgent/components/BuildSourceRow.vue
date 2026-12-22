<script setup>
import { useI18n } from 'vue-i18n';
import { sourceStatusText } from '../helpers/sourceStatus';

// One kind of content on Build my agent: what's there with its status, and in the slot a way to add more.
defineProps({
  icon: { type: String, required: true },
  title: { type: String, required: true },
  sources: { type: Array, required: true },
});
const { t } = useI18n();
</script>

<template>
  <li class="flex items-start gap-3 py-4">
    <span
      :class="icon"
      class="size-4 mt-0.5 shrink-0 text-n-teal-10"
      aria-hidden="true"
    />
    <div class="flex flex-col flex-1 min-w-0 gap-2">
      <p class="m-0 text-body-main font-medium text-n-slate-12 text-pretty">
        {{ title }}
      </p>
      <p
        v-for="source in sources"
        :key="source.id"
        class="flex flex-wrap gap-x-2 m-0 text-body-main text-pretty"
      >
        <span class="text-n-slate-12 break-all">
          {{ source.title || source.name }}
        </span>
        <span
          :class="
            source.status === 'failed' ? 'text-n-ruby-11' : 'text-n-slate-11'
          "
        >
          {{ sourceStatusText(t, source) }}
        </span>
      </p>
      <slot />
    </div>
  </li>
</template>
