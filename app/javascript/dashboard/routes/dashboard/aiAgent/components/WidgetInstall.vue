<script setup>
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useAlert } from 'dashboard/composables';
import { copyTextToClipboard } from 'shared/helpers/clipboard';
import Button from 'dashboard/components-next/button/Button.vue';

const props = defineProps({
  inbox: { type: Object, required: true },
});

const { t } = useI18n();
const open = ref(false);

const copy = async () => {
  await copyTextToClipboard(props.inbox.web_widget_script);
  useAlert(t('AI_AGENT.CHANNELS.INSTALL.COPIED'));
};
</script>

<template>
  <div class="flex flex-col gap-2">
    <button
      type="button"
      :aria-expanded="open"
      class="flex items-center gap-1 self-start text-body-main text-n-teal-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-n-teal-9 text-pretty"
      @click="open = !open"
    >
      <span class="i-lucide-code size-4" aria-hidden="true" />
      {{ t('AI_AGENT.CHANNELS.INSTALL.TOGGLE') }}
    </button>
    <div v-if="open" class="flex flex-col gap-2">
      <p class="text-body-main text-n-slate-11 text-pretty">
        {{ t('AI_AGENT.CHANNELS.INSTALL.HELP') }}
      </p>
      <pre
        tabindex="0"
        :aria-label="t('AI_AGENT.CHANNELS.INSTALL.CODE_LABEL')"
        class="reset-base m-0 p-3 rounded-md outline outline-1 outline-n-weak bg-n-alpha-2 text-n-slate-12 font-mono text-label-small whitespace-pre-wrap break-all text-pretty"
        >{{ inbox.web_widget_script }}</pre
      >
      <Button
        :label="t('AI_AGENT.CHANNELS.INSTALL.COPY')"
        icon="i-lucide-copy"
        variant="faded"
        color="slate"
        size="sm"
        class="self-start"
        @click="copy"
      />
    </div>
  </div>
</template>
