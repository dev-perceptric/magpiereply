<script setup>
import { computed, onMounted, provide, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import Spinner from 'dashboard/components-next/spinner/Spinner.vue';
import StepInstall from '../../aiAgent/components/setup/StepInstall.vue';
import StepReplies from '../../aiAgent/components/setup/StepReplies.vue';
import StepAddress from '../components/StepAddress.vue';
import StepConnected from '../components/StepConnected.vue';
import StepMailbox from '../components/StepMailbox.vue';
import { useChannelWizard } from '../composables/useChannelWizard';
import { DONE_STEP } from '../constants/channelWizard';

// The guided way to connect website chat or email, one question at a time.
const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const { kind } = route.params;

const wizard = useChannelWizard(Number(route.params.accountId), kind);
const { inbox, steps, load, canOpen } = wizard;
provide('setupWizard', wizard);

const SCREENS = {
  address: StepAddress,
  install: StepInstall,
  mailbox: StepMailbox,
  replies: StepReplies,
  [DONE_STEP]: StepConnected,
};

const isLoading = ref(true);
const step = computed(() => route.params.step || '');
const number = computed(() => steps.value.indexOf(step.value) + 1);

// The inbox stays in the address bar, so a refresh carries on with the same one.
const goTo = (name, how = 'push') =>
  router[how]({
    name: 'channels_add',
    params: { kind, step: name },
    query: inbox.value ? { inbox: inbox.value.id } : {},
  });
const next = () => goTo(steps.value[number.value] ?? DONE_STEP);
const back = () => {
  const previous =
    step.value === DONE_STEP
      ? steps.value.at(-1)
      : steps.value[number.value - 2];
  if (previous) goTo(previous);
  else router.push({ name: 'channels_index' });
};

// A link or a refresh can land on a step that isn't ready yet.
const settle = () => {
  if (isLoading.value || route.name !== 'channels_add') return;
  if (!step.value || !canOpen(step.value)) goTo('address', 'replace');
};
watch(step, settle);

onMounted(async () => {
  await load(Number(route.query.inbox));
  isLoading.value = false;
  settle();
});
</script>

<template>
  <div class="flex-1 w-full h-full min-w-0 overflow-y-auto bg-n-surface-1">
    <div v-if="isLoading" class="flex justify-center py-20">
      <Spinner />
    </div>
    <component
      :is="SCREENS[step]"
      v-else-if="step && canOpen(step)"
      :key="step"
      :name="t(`CHANNELS_PAGE.WIZARD.NAME.${kind.toUpperCase()}`)"
      :step="number"
      :steps="number ? steps.length : 0"
      :can-stay-off="step === 'replies' || undefined"
      @next="next"
      @back="back"
    />
  </div>
</template>
