<script setup>
import EmptyStateLayout from 'dashboard/components-next/EmptyStateLayout.vue';
import FeaturePlaceholder from './FeaturePlaceholder.vue';

defineProps({
  figure: { type: String, required: true },
  message: { type: String, required: true },
  description: { type: String, default: '' },
});
</script>

<template>
  <EmptyStateLayout :figure="figure" :title="message" :subtitle="description">
    <template #actions>
      <FeaturePlaceholder />
    </template>
  </EmptyStateLayout>
</template>
