<script>
import EmptyStateLayout from 'dashboard/components-next/EmptyStateLayout.vue';
import NextButton from 'dashboard/components-next/button/Button.vue';

export default {
  components: {
    EmptyStateLayout,
    NextButton,
  },
};
</script>

<template>
  <div class="h-full w-full p-6 col-span-6">
    <EmptyStateLayout
      figure="chairs"
      :title="$t('TEAMS_SETTINGS.FINISH.TITLE')"
      :subtitle="$t('TEAMS_SETTINGS.FINISH.MESSAGE')"
    >
      <template #actions>
        <router-link :to="{ name: 'settings_teams_list' }">
          <NextButton :label="$t('TEAMS_SETTINGS.FINISH.BUTTON_TEXT')" />
        </router-link>
      </template>
    </EmptyStateLayout>
  </div>
</template>
