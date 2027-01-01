<script setup>
import { computed, inject } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import Button from 'dashboard/components-next/button/Button.vue';
import HairlineFigure from 'dashboard/components-next/hairline/HairlineFigure.vue';
import WizardPage from '../wizard/WizardPage.vue';

const { t } = useI18n();
const router = useRouter();
const { agentName, mode, isSeen, hasOtherChanges } = inject('setupWizard');

const name = computed(() => agentName.value || 'Magpie');
</script>

<template>
  <WizardPage
    :title="t('AI_AGENT.SETUP_WIZARD.DONE.TITLE', { name })"
    :help="
      mode === 'auto'
        ? t('AI_AGENT.SETUP_WIZARD.DONE.AUTO_HELP')
        : t('AI_AGENT.SETUP_WIZARD.DONE.DRAFT_HELP')
    "
  >
    <template v-if="!isSeen || hasOtherChanges" #default>
      <p
        v-if="!isSeen"
        class="flex items-start gap-2.5 px-3.5 py-3 m-0 rounded-lg text-body-main bg-n-amber-3 text-n-amber-11 text-pretty"
      >
        <span
          class="i-lucide-code-xml size-4 mt-0.5 shrink-0"
          aria-hidden="true"
        />
        {{ t('AI_AGENT.SETUP_WIZARD.DONE.NOT_SEEN') }}
      </p>
      <p
        v-if="hasOtherChanges"
        class="flex items-start gap-2.5 px-3.5 py-3 m-0 rounded-lg text-body-main bg-n-amber-3 text-n-amber-11 text-pretty"
      >
        <span
          class="i-lucide-cloud-upload size-4 mt-0.5 shrink-0"
          aria-hidden="true"
        />
        {{ t('AI_AGENT.SETUP_WIZARD.DONE.UNPUBLISHED') }}
      </p>
    </template>
    <template #actions>
      <Button
        color="teal"
        size="lg"
        :label="t('AI_AGENT.SETUP_WIZARD.DONE.FINISH')"
        @click="router.push({ name: 'ai_agent_get_started' })"
      />
      <Button
        variant="link"
        color="slate"
        :label="t('AI_AGENT.SETUP_WIZARD.DONE.WITH_AI')"
        @click="router.push({ name: 'ai_agent_train_with_ai' })"
      />
      <Button
        variant="link"
        color="slate"
        :label="t('AI_AGENT.SETUP_WIZARD.DONE.ADD_CHANNEL')"
        @click="router.push({ name: 'channels_index' })"
      />
    </template>
    <template #stage>
      <HairlineFigure tone="teal" name="bell" />
    </template>
  </WizardPage>
</template>
