<script setup>
import { computed, inject, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from 'dashboard/components-next/button/Button.vue';
import HairlineFigure from 'dashboard/components-next/hairline/HairlineFigure.vue';
import Input from 'dashboard/components-next/input/Input.vue';
import BrowserPicture from '../../aiAgent/components/wizard/BrowserPicture.vue';
import WizardPage from '../../aiAgent/components/wizard/WizardPage.vue';
import WizardError from '../../aiAgent/components/setup/WizardError.vue';
import { hostOf } from '../../aiAgent/helpers/websiteAddress';

const emit = defineEmits(['next']);
const { t } = useI18n();
const { kind, address, saveAddress } = inject('setupWizard');

const isEmail = kind === 'email';
const typed = ref(address.value);
const error = ref('');
const isSaving = ref(false);
const shownAddress = computed(() => hostOf(typed.value) || typed.value);

const words = isEmail
  ? {
      title: t('CHANNELS_PAGE.WIZARD.EMAIL.TITLE'),
      help: t('CHANNELS_PAGE.WIZARD.EMAIL.HELP'),
      label: t('CHANNELS_PAGE.WIZARD.EMAIL.LABEL'),
      placeholder: t('CHANNELS_PAGE.WIZARD.EMAIL.PLACEHOLDER'),
      invalid: t('CHANNELS_PAGE.WIZARD.EMAIL.INVALID'),
    }
  : {
      title: t('CHANNELS_PAGE.WIZARD.WEBSITE.TITLE'),
      help: t('CHANNELS_PAGE.WIZARD.WEBSITE.HELP'),
      label: t('AI_AGENT.SETUP_WIZARD.WEBSITE.LABEL'),
      placeholder: t('AI_AGENT.SETUP_WIZARD.WEBSITE.PLACEHOLDER'),
      invalid: t('AI_AGENT.SETUP_WIZARD.WEBSITE.INVALID'),
    };

const save = async () => {
  if (!typed.value.trim() || isSaving.value) return;
  isSaving.value = true;
  error.value = '';
  const result = await saveAddress(typed.value);
  isSaving.value = false;
  if (result.isSaved) emit('next');
  else {
    error.value = result.isBadAddress
      ? words.invalid
      : result.error || t('AI_AGENT.SETUP_WIZARD.ERROR');
  }
};
</script>

<template>
  <WizardPage :title="words.title" :help="words.help">
    <Input
      v-model="typed"
      :name="kind"
      :inputmode="isEmail ? 'email' : 'url'"
      :autocomplete="isEmail ? 'email' : 'url'"
      :label="words.label"
      :placeholder="words.placeholder"
      :message-type="error ? 'error' : 'info'"
      custom-input-class="!h-12 !text-base"
      @enter="save"
    />
    <WizardError v-if="error" :message="error" />
    <template #actions>
      <Button
        color="teal"
        size="lg"
        :label="t('AI_AGENT.SETUP_WIZARD.CONTINUE')"
        :disabled="!typed.trim()"
        :is-loading="isSaving"
        @click="save"
      />
    </template>
    <template #stage>
      <HairlineFigure v-if="isEmail" tone="teal" name="tray" />
      <BrowserPicture v-else :address="shownAddress" has-chat />
    </template>
  </WizardPage>
</template>
