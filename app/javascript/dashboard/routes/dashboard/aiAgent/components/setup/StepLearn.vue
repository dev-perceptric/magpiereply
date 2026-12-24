<script setup>
import { computed, inject, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import Button from 'dashboard/components-next/button/Button.vue';
import { FILE_TYPES } from '../../constants/sources';
import {
  rememberSetupReturn,
  takeSetupReturn,
} from '../../helpers/setupProgress';
import { hostOf } from '../../helpers/websiteAddress';
import HairlineFigure from 'dashboard/components-next/hairline/HairlineFigure.vue';
import ImportDialog from '../ImportDialog.vue';
import SnippetEditor from '../SnippetEditor.vue';
import WizardPage from '../wizard/WizardPage.vue';
import LearnRow from './LearnRow.vue';
import WizardError from './WizardError.vue';

const emit = defineEmits(['next', 'goTo']);
const { t } = useI18n();
const { inbox, sources, pages, isReading, hasContent, refreshSources } =
  inject('setupWizard');

const error = ref('');
const errorOf = caught =>
  caught?.response?.data?.error || t('AI_AGENT.SETUP_WIZARD.ERROR');
// Being on this step means any sign-in we left for is over.
onMounted(() => {
  takeSetupReturn();
  refreshSources().catch(caught => {
    error.value = errorOf(caught);
  });
});

const fileInput = ref(null);
const isUploading = ref(false);
const uploadFiles = async event => {
  const files = [...event.target.files];
  event.target.value = '';
  error.value = '';
  isUploading.value = true;
  const uploads = await Promise.allSettled(
    files.map(file => aiAgentAPI.addFile(file))
  );
  const failed = uploads.find(upload => upload.status === 'rejected');
  if (failed) error.value = errorOf(failed.reason);
  await refreshSources().catch(() => {});
  isUploading.value = false;
};

// The kind of help center being brought in. Intercom may leave for a sign-in page, which comes back to Content.
const importing = ref('');
const openImport = kind => {
  rememberSetupReturn();
  importing.value = kind;
};
const closeImport = () => {
  takeSetupReturn();
  importing.value = '';
};
const importSaved = () => {
  closeImport();
  refreshSources().catch(() => {});
};

const isWriting = ref(false);
const isSavingNote = ref(false);
const noteError = ref('');
const saveNote = async note => {
  isSavingNote.value = true;
  noteError.value = '';
  try {
    await aiAgentAPI.addSnippet(note);
    isWriting.value = false;
    await refreshSources().catch(() => {});
  } catch (caught) {
    noteError.value = errorOf(caught);
  } finally {
    isSavingNote.value = false;
  }
};

// What one row has so far. A problem shows first, since it's the one thing to act on.
const progressOf = kind => {
  const items = sources.value.filter(source => source.kind === kind);
  if (!items.length) return {};
  if (items.some(source => source.status === 'reading')) {
    return {
      status: t('AI_AGENT.SETUP_WIZARD.LEARN.READING'),
      tone: 'reading',
    };
  }
  if (items.every(source => source.status === 'failed')) {
    return {
      status: t('AI_AGENT.SETUP_WIZARD.LEARN.FAILED'),
      tone: 'failed',
      ...(items[0].error && { help: items[0].error }),
    };
  }
  const total = items.reduce((sum, source) => sum + (source.pages || 0), 0);
  return {
    status: t('AI_AGENT.SETUP_WIZARD.LEARN.READY', { n: total }, total),
    tone: 'ready',
  };
};

const rows = computed(() => [
  {
    kind: 'website',
    title: t('AI_AGENT.SETUP_WIZARD.LEARN.WEBSITE'),
    help: hostOf(inbox.value?.website_url),
    icon: 'i-lucide-globe',
    add: () => emit('goTo', 'website'),
  },
  {
    kind: 'file',
    title: t('AI_AGENT.SETUP_WIZARD.LEARN.FILES'),
    help: t('AI_AGENT.SETUP_WIZARD.LEARN.FILES_HELP'),
    icon: 'i-lucide-file-text',
    add: () => fileInput.value.click(),
    isBusy: isUploading.value,
  },
  {
    kind: 'zendesk',
    title: t('AI_AGENT.SETUP_WIZARD.LEARN.ZENDESK'),
    help: t('AI_AGENT.SETUP_WIZARD.LEARN.ARTICLES_HELP'),
    app: 'zendesk',
    add: () => openImport('zendesk'),
  },
  {
    kind: 'intercom',
    title: t('AI_AGENT.SETUP_WIZARD.LEARN.INTERCOM'),
    help: t('AI_AGENT.SETUP_WIZARD.LEARN.ARTICLES_HELP'),
    app: 'intercom',
    add: () => openImport('intercom'),
  },
  {
    kind: 'snippet',
    title: t('AI_AGENT.SETUP_WIZARD.LEARN.NOTE'),
    help: t('AI_AGENT.SETUP_WIZARD.LEARN.NOTE_HELP'),
    icon: 'i-lucide-pencil-line',
    add: () => {
      isWriting.value = true;
    },
  },
]);
</script>

<template>
  <WizardPage
    :title="t('AI_AGENT.SETUP_WIZARD.LEARN.TITLE')"
    :help="t('AI_AGENT.SETUP_WIZARD.LEARN.HELP')"
  >
    <div class="flex flex-col gap-2.5">
      <LearnRow
        v-for="row in rows"
        :key="row.kind"
        :title="row.title"
        :help="row.help"
        :icon="row.icon"
        :app="row.app"
        :is-busy="row.isBusy"
        :add-label="t('AI_AGENT.SETUP_WIZARD.LEARN.ADD')"
        v-bind="progressOf(row.kind)"
        @add="row.add"
      />
      <input
        ref="fileInput"
        type="file"
        multiple
        hidden
        tabindex="-1"
        :accept="FILE_TYPES"
        :aria-label="t('AI_AGENT.SETUP_WIZARD.LEARN.FILES')"
        @change="uploadFiles"
      />
    </div>
    <WizardError v-if="error" :message="error" />
    <ImportDialog
      v-if="importing"
      :kind="importing"
      @saved="importSaved"
      @close="closeImport"
    />
    <SnippetEditor
      v-if="isWriting"
      :error="noteError"
      :is-saving="isSavingNote"
      @save="saveNote"
      @close="isWriting = false"
    />
    <template #actions>
      <Button
        color="teal"
        size="lg"
        :label="t('AI_AGENT.SETUP_WIZARD.CONTINUE')"
        :disabled="!hasContent"
        @click="emit('next')"
      />
      <Button
        v-if="!hasContent"
        variant="link"
        color="slate"
        :label="t('AI_AGENT.SETUP_WIZARD.SKIP')"
        @click="emit('next')"
      />
    </template>
    <template #stage>
      <HairlineFigure tone="teal" name="pile" />
      <p class="m-0 text-lg font-medium text-center text-n-slate-12">
        <span class="tabular-nums">{{ pages }}</span>
        {{ t('AI_AGENT.SETUP_WIZARD.LEARN.PAGES', pages) }}
      </p>
      <p class="m-0 text-center text-body-main text-n-slate-11 text-balance">
        {{
          isReading
            ? t('AI_AGENT.SETUP_WIZARD.LEARN.KEEPS_READING')
            : t('AI_AGENT.SETUP_WIZARD.LEARN.READY_CAPTION')
        }}
      </p>
    </template>
  </WizardPage>
</template>
