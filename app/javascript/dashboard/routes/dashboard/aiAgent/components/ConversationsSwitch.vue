<script setup>
import { useId } from 'vue';
import { useI18n } from 'vue-i18n';
import Switch from 'dashboard/components-next/switch/Switch.vue';

// Whether Magpie may read past conversations for its drafts. Off until someone turns it on.
defineProps({
  disabled: { type: Boolean, default: false },
});
const isOn = defineModel({ type: Boolean, default: false });
const { t } = useI18n();
const helpId = useId();
</script>

<template>
  <div class="flex items-start gap-3">
    <Switch
      v-model="isOn"
      color="teal"
      class="mt-0.5"
      :aria-label="t('AI_AGENT.DRAFTING.CONVERSATIONS')"
      :aria-describedby="helpId"
      :disabled="disabled"
      data-test="read-conversations"
    />
    <div class="flex flex-col gap-0.5">
      <p class="m-0 text-body-main font-medium text-n-slate-12 text-pretty">
        {{ t('AI_AGENT.DRAFTING.CONVERSATIONS') }}
      </p>
      <p :id="helpId" class="m-0 text-body-main text-n-slate-11 text-pretty">
        {{ t('AI_AGENT.DRAFTING.CONVERSATIONS_HELP') }}
      </p>
    </div>
  </div>
</template>
