<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useMapGetter } from 'dashboard/composables/store';
import EmptyStateLayout from 'dashboard/components-next/EmptyStateLayout.vue';
import Spinner from 'dashboard/components-next/spinner/Spinner.vue';

const props = defineProps({
  // The notification is there, but its messages didn't load.
  hasFailed: { type: Boolean, default: false },
});

const { t } = useI18n();
const uiFlags = useMapGetter('notifications/getUIFlags');
const meta = useMapGetter('notifications/getMeta');

const emptyState = computed(() => {
  if (props.hasFailed)
    return {
      figure: 'loupe',
      title: t('INBOX.LIST.NO_MESSAGES_AVAILABLE'),
      subtitle: t('INBOX.LIST.NO_MESSAGES_DESCRIPTION'),
    };
  return {
    figure: 'bell',
    title: meta.value.count ? t('INBOX.LIST.NOTE') : t('INBOX.LIST.CAUGHT_UP'),
    subtitle: t('INBOX.LIST.NOTE_DESCRIPTION'),
  };
});
</script>

<template>
  <div
    class="items-center justify-center hidden w-full h-full bg-n-surface-1 lg:flex"
  >
    <Spinner v-if="uiFlags.isFetching" class="text-n-blue-11" />
    <EmptyStateLayout v-else v-bind="emptyState" />
  </div>
</template>
