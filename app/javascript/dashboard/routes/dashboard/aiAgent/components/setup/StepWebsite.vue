<script setup>
import { computed, inject, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from 'dashboard/components-next/button/Button.vue';
import Input from 'dashboard/components-next/input/Input.vue';
import { hostOf } from '../../helpers/websiteAddress';
import BrowserPicture from '../wizard/BrowserPicture.vue';
import WizardPage from '../wizard/WizardPage.vue';
import WizardError from './WizardError.vue';

const emit = defineEmits(['next']);
const { t } = useI18n();
const { website, saveWebsite } = inject('setupWizard');

const address = ref(website.value);
const error = ref('');
const canGoOn = ref(false);
const isSaving = ref(false);
const shownAddress = computed(() => hostOf(address.value) || address.value);

const save = async () => {
  if (!address.value.trim() || isSaving.value) return;
  isSaving.value = true;
  error.value = '';
  const result = await saveWebsite(address.value);
  isSaving.value = false;
  if (result.isSaved) {
    emit('next');
    return;
  }
  canGoOn.value = Boolean(result.canGoOn);
  error.value = result.isBadAddress
    ? t('AI_AGENT.SETUP_WIZARD.WEBSITE.INVALID')
    : result.error || t('AI_AGENT.SETUP_WIZARD.ERROR');
};
</script>

<template>
  <WizardPage
    :title="t('AI_AGENT.SETUP_WIZARD.WEBSITE.TITLE')"
    :help="t('AI_AGENT.SETUP_WIZARD.WEBSITE.HELP')"
  >
    <Input
      v-model="address"
      name="website"
      inputmode="url"
      autocomplete="url"
      :label="t('AI_AGENT.SETUP_WIZARD.WEBSITE.LABEL')"
      :placeholder="t('AI_AGENT.SETUP_WIZARD.WEBSITE.PLACEHOLDER')"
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
        :disabled="!address.trim()"
        :is-loading="isSaving"
        @click="save"
      />
      <Button
        v-if="error && canGoOn"
        variant="link"
        color="slate"
        :label="t('AI_AGENT.SETUP_WIZARD.WEBSITE.GO_ON')"
        @click="emit('next')"
      />
    </template>
    <template #stage>
      <BrowserPicture :address="shownAddress" has-chat />
    </template>
  </WizardPage>
</template>
