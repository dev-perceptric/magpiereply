<script setup>
// The pages Magpie's answer came from, as links under it.
defineProps({
  sources: { type: Array, required: true },
});
</script>

<template>
  <div class="mt-2 pt-2 border-t border-n-weak text-xs">
    <p class="mb-1 text-n-slate-11">{{ $t('ANSWER_SOURCES') }}</p>
    <ul class="flex flex-col gap-1">
      <li v-for="source in sources" :key="source.url">
        <a
          :href="source.url"
          target="_blank"
          rel="noopener noreferrer nofollow"
          class="text-n-slate-12 underline break-words"
        >
          {{ source.title || source.url }}
        </a>
      </li>
    </ul>
  </div>
</template>
