<script setup>
import EmptyStateLayout from 'dashboard/components-next/EmptyStateLayout.vue';

defineProps({
  isLoading: {
    type: Boolean,
    default: false,
  },
  noRecordsFound: {
    type: Boolean,
    default: false,
  },
  loadingMessage: {
    type: String,
    default: '',
  },
  noRecordsMessage: {
    type: String,
    default: '',
  },
  noRecordsDescription: {
    type: String,
    default: '',
  },
  // A name from components-next/hairline/figures.
  noRecordsFigure: {
    type: String,
    default: 'tray',
  },
});
</script>

<template>
  <div class="flex flex-col w-full h-full gap-4 font-inter">
    <slot name="header" />
    <!-- Added to render any templates that should be rendered before body -->
    <main>
      <slot name="preBody" />
      <slot v-if="isLoading" name="loading">
        <woot-loading-state :message="loadingMessage" />
      </slot>
      <EmptyStateLayout
        v-else-if="noRecordsFound"
        :figure="noRecordsFigure"
        :title="noRecordsMessage"
        :subtitle="noRecordsDescription"
      />
      <slot v-else name="body" />
      <!-- Do not delete the slot below. It is required to render anything that is not defined in the above slots. -->
      <slot />
    </main>
  </div>
</template>
