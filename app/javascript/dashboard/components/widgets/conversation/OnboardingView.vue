<script setup>
import { useRouter } from 'vue-router';
import EmptyStateLayout from 'dashboard/components-next/EmptyStateLayout.vue';
import Button from 'dashboard/components-next/button/Button.vue';

const router = useRouter();
</script>

<template>
  <EmptyStateLayout
    figure="tray"
    :title="$t('ONBOARDING.TITLE')"
    :subtitle="$t('ONBOARDING.DESCRIPTION')"
    class="h-full"
  >
    <template #actions>
      <div class="flex flex-wrap justify-center gap-2">
        <Button
          size="sm"
          icon="i-lucide-plus"
          :label="$t('ONBOARDING.CONNECT_CHANNEL')"
          @click="router.push({ name: 'settings_inbox_new' })"
        />
        <Button
          size="sm"
          color="slate"
          variant="faded"
          :label="$t('ONBOARDING.INVITE_TEAM')"
          @click="router.push({ name: 'agent_list' })"
        />
      </div>
    </template>
  </EmptyStateLayout>
</template>
