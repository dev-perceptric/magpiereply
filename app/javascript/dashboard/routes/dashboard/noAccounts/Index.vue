<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useMapGetter } from 'dashboard/composables/store';
import NextButton from 'dashboard/components-next/button/Button.vue';
import Auth from 'dashboard/api/auth';
import EmptyStateLayout from 'dashboard/components-next/EmptyStateLayout.vue';

const { t } = useI18n();
const isOnChatwootCloud = useMapGetter('globalConfig/isOnChatwootCloud');

const message = computed(() => {
  if (isOnChatwootCloud.value) {
    return t('APP_GLOBAL.NO_ACCOUNTS.MESSAGE_CLOUD');
  }
  return t('APP_GLOBAL.NO_ACCOUNTS.MESSAGE_SELF_HOSTED');
});

const handleLogout = () => {
  Auth.logout();
};
</script>

<template>
  <div
    class="flex flex-col flex-1 items-center justify-center w-full h-full gap-6 bg-n-surface-1"
  >
    <EmptyStateLayout
      figure="signpost"
      :title="$t('APP_GLOBAL.NO_ACCOUNTS.TITLE')"
      :subtitle="message"
    >
      <template #actions>
        <NextButton
          variant="smooth"
          color-scheme="secondary"
          :label="$t('APP_GLOBAL.NO_ACCOUNTS.LOGOUT')"
          @click="handleLogout"
        />
      </template>
    </EmptyStateLayout>
  </div>
</template>
