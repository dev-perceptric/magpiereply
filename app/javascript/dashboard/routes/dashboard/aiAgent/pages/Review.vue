<script setup>
defineProps({
  setId: { type: String, required: true },
});
</script>

<template>
  <div :data-set="setId" />
</template>
