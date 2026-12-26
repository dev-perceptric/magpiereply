<script setup>
import { computed, inject, onBeforeUnmount, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { useAlert } from 'dashboard/composables';
import aiAgentAPI from 'dashboard/api/aiAgent';
import Dialog from 'dashboard/components-next/dialog/Dialog.vue';
import Input from 'dashboard/components-next/input/Input.vue';
import ImportDialog from '../components/ImportDialog.vue';
import Recommendations from '../components/Recommendations.vue';
import SnippetEditor from '../components/SnippetEditor.vue';
import SourcesTable from '../components/SourcesTable.vue';
import {
  IMPORT_KINDS,
  PICK_SETTING,
  kindForProvider,
  takeImportSignIn,
} from '../constants/imports';
import { takeSetupReturn } from '../helpers/setupProgress';
import { MAX_SNIPPET_TITLE } from '../constants/limits';
import { FILE_TYPES, SOURCES_POLL_MS } from '../constants/sources';
import AgentPageHeader from '../components/AgentPageHeader.vue';
import SectionTitle from '../components/SectionTitle.vue';
import AppLogo from '../components/AppLogo.vue';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const { reloadNeeds } = inject('aiAgent', {});

const sources = ref([]);
const portals = ref([]);
const gaps = ref([]);
let timer = null;

const errorMessage = error =>
  error?.response?.data?.error || t('AI_AGENT.CONTENT.ERROR');

const stopPolling = () => {
  clearTimeout(timer);
  timer = null;
};

const loadSources = async () => {
  stopPolling();
  try {
    const { data } = await aiAgentAPI.sources();
    sources.value = data.sources;
    portals.value = data.portals ?? [];
  } catch (error) {
    useAlert(errorMessage(error));
    return false;
  }
  if (sources.value.some(source => source.status === 'reading')) {
    timer = setTimeout(loadSources, SOURCES_POLL_MS);
  }
  return true;
};

const loadGaps = async () => {
  try {
    const { data } = await aiAgentAPI.gaps();
    gaps.value = data.gaps;
  } catch (error) {
    useAlert(errorMessage(error));
  }
};

// Runs an API call, reports a failure, and says whether it worked.
const attempt = async call => {
  try {
    await call();
    return true;
  } catch (error) {
    useAlert(errorMessage(error));
    return false;
  }
};

// Website
const websiteDialog = ref(null);
const websiteUrl = ref('');
const isAddingWebsite = ref(false);
const openWebsiteDialog = () => {
  websiteUrl.value = '';
  websiteDialog.value?.open();
};
const addWebsite = async () => {
  if (!websiteUrl.value.trim()) return;
  isAddingWebsite.value = true;
  const added = await attempt(() =>
    aiAgentAPI.addWebsite(websiteUrl.value.trim())
  );
  isAddingWebsite.value = false;
  if (!added) return;
  websiteDialog.value?.close();
  await loadSources();
};

// File
const fileInputRef = ref(null);
const openFileDialog = () => fileInputRef.value?.click();
const uploadFile = async event => {
  const [file] = event.target.files || [];
  event.target.value = '';
  if (!file) return;
  if (await attempt(() => aiAgentAPI.addFile(file))) await loadSources();
};

// Snippet: `editing` is { source, title, body, gapId } while the editor is open.
const editing = ref(null);
const snippetError = ref('');
const isSavingSnippet = ref(false);
const openSnippetEditor = form => {
  snippetError.value = '';
  editing.value = { source: null, title: '', body: '', gapId: null, ...form };
};
const addFromGap = gap =>
  openSnippetEditor({
    title: gap.question.slice(0, MAX_SNIPPET_TITLE),
    body: gap.answer ?? '',
    gapId: gap.id,
  });
const editSnippet = source =>
  openSnippetEditor({
    source,
    title: source.title || source.name,
    body: source.body ?? '',
  });

const saveSnippet = async ({ title, body }) => {
  const { source, gapId } = editing.value;
  isSavingSnippet.value = true;
  snippetError.value = '';
  try {
    if (source) await aiAgentAPI.updateSnippet(source.id, { title, body });
    else await aiAgentAPI.addSnippet({ title, body, gapId });
  } catch (error) {
    snippetError.value = errorMessage(error);
    return;
  } finally {
    isSavingSnippet.value = false;
  }
  editing.value = null;
  await Promise.all([loadSources(), gapId ? loadGaps() : null]);
};

const dismissGap = async gap => {
  if (!(await attempt(() => aiAgentAPI.dismissGap(gap.id)))) return;
  gaps.value = gaps.value.filter(item => item.id !== gap.id);
};

// Import: `importing` is { kind, source } while the dialog is open.
const importing = ref(null);
const importedKinds = computed(() => sources.value.map(item => item.kind));
const openImport = (kind, source = null) => {
  importing.value = { kind, source };
};
const importSaved = () => {
  importing.value = null;
  loadSources();
};

// The provider's sign-in page sends the admin back here with how it went (Shopify by way of the Data page).
// Only a sign-in started here goes on: a new import to its picker, or straight to importing; an import that already
// exists is read again with the new sign-in.
const showSignInReturn = async () => {
  const { app, result, message, ...rest } = route.query;
  const kind = kindForProvider(app);
  if (!kind) return;
  router.replace({ query: rest });
  const startedHere = takeImportSignIn(kind);
  if (result !== 'connected' || !startedHere) {
    useAlert(message || t('AI_AGENT.CONTENT.ERROR'));
    return;
  }
  const existing = sources.value.find(item => item.kind === kind);
  if (!existing && PICK_SETTING[kind]) {
    openImport(kind);
  } else if (!existing) {
    // Shopify and Intercom have nothing to pick: import straight after signing in.
    if (await attempt(() => aiAgentAPI.addImport({ kind }))) {
      await loadSources();
    }
  } else if (await attempt(() => aiAgentAPI.readSource(existing.id))) {
    await loadSources();
  }
};

// Table actions
const toggleUse = async (record, kind, use) => {
  const isPortal = kind === 'portal';
  const list = isPortal ? portals : sources;
  const same = item =>
    isPortal ? item.slug === record.slug : item.id === record.id;
  const mark = value => {
    list.value = list.value.map(item =>
      same(item) ? { ...item, use_for_magpie: value } : item
    );
  };
  const previous = record.use_for_magpie;
  mark(use);
  const saved = await attempt(() =>
    isPortal
      ? aiAgentAPI.setPortalUse(record.slug, use)
      : aiAgentAPI.setSourceUse(record.id, use)
  );
  if (!saved) mark(previous);
};
const readAgain = async source => {
  if (await attempt(() => aiAgentAPI.readSource(source.id)))
    await loadSources();
};
const remove = async source => {
  if (!(await attempt(() => aiAgentAPI.removeSource(source.id)))) return;
  reloadNeeds?.();
  await loadSources();
};

// Every way to add content, as tiles: writing it here first, then imports.
const tiles = computed(() => [
  {
    key: 'WEBSITE',
    icon: 'i-lucide-globe',
    title: t('AI_AGENT.CONTENT.ADD.WEBSITE.TITLE'),
    body: t('AI_AGENT.CONTENT.ADD.WEBSITE.BODY'),
    onClick: openWebsiteDialog,
  },
  {
    key: 'FILE',
    icon: 'i-lucide-file-up',
    title: t('AI_AGENT.CONTENT.ADD.FILE.TITLE'),
    body: t('AI_AGENT.CONTENT.ADD.FILE.BODY'),
    onClick: openFileDialog,
  },
  {
    key: 'SNIPPET',
    icon: 'i-lucide-text-quote',
    title: t('AI_AGENT.CONTENT.ADD.SNIPPET.TITLE'),
    body: t('AI_AGENT.CONTENT.ADD.SNIPPET.BODY'),
    onClick: () => openSnippetEditor({}),
  },
  ...IMPORT_KINDS.map(({ kind }) => ({
    key: kind.toUpperCase(),
    app: kind,
    title: t(`AI_AGENT.CONTENT.IMPORT.${kind.toUpperCase()}.TITLE`),
    body: t(`AI_AGENT.CONTENT.IMPORT.${kind.toUpperCase()}.BODY`),
    done: importedKinds.value.includes(kind),
    onClick: () => openImport(kind),
  })),
]);

onMounted(async () => {
  loadGaps();
  const isSignInReturn = Boolean(kindForProvider(route.query.app));
  // Without the list there is no telling whether the import already exists.
  if (await loadSources()) await showSignInReturn();
  // A sign-in started in the setup wizard goes back there.
  if (isSignInReturn && takeSetupReturn()) {
    router.push({ name: 'ai_agent_setup', params: { step: 'learn' } });
  }
});
onBeforeUnmount(stopPolling);
</script>

<template>
  <div class="flex flex-col gap-8 max-w-4xl">
    <AgentPageHeader :title="t('AI_AGENT.CONTENT.TITLE')" />

    <section class="flex flex-col gap-3">
      <SectionTitle
        icon="i-lucide-upload"
        :title="t('AI_AGENT.CONTENT.ADD.TITLE')"
      />
      <input
        ref="fileInputRef"
        type="file"
        :accept="FILE_TYPES"
        class="hidden"
        @change="uploadFile"
      />
      <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <button
          v-for="tile in tiles"
          :key="tile.key"
          v-tooltip.bottom="tile.body"
          type="button"
          :data-test="`add-${tile.key.toLowerCase()}`"
          :aria-description="tile.body"
          :disabled="tile.done"
          class="group flex items-center gap-3 h-16 px-4 text-start rounded-xl outline outline-1 -outline-offset-1 outline-n-weak bg-n-solid-1 transition duration-150 enabled:hover:outline-n-teal-7 enabled:hover:shadow-sm disabled:cursor-default"
          @click="tile.onClick"
        >
          <AppLogo v-if="tile.app" :app="tile.app" />
          <span
            v-else
            class="grid place-content-center size-8 shrink-0 rounded-lg bg-n-teal-3 text-n-teal-11"
            aria-hidden="true"
          >
            <span class="size-4" :class="tile.icon" />
          </span>
          <span
            class="flex-1 min-w-0 truncate text-body-main font-medium text-n-slate-12"
          >
            {{ tile.title }}
          </span>
          <span
            v-if="tile.done"
            v-tooltip.top="t('AI_AGENT.CONTENT.IMPORT.IMPORTED')"
            role="img"
            :aria-label="t('AI_AGENT.CONTENT.IMPORT.IMPORTED')"
            class="i-lucide-circle-check size-4 shrink-0 text-n-teal-10"
          />
          <span
            v-else
            class="i-lucide-plus size-4 shrink-0 text-n-slate-9 transition-colors group-hover:text-n-teal-11"
            aria-hidden="true"
          />
        </button>
      </div>
    </section>

    <Recommendations
      v-if="gaps.length"
      :gaps="gaps"
      @add="addFromGap"
      @dismiss="dismissGap"
    />

    <SourcesTable
      :sources="sources"
      :portals="portals"
      @toggle="toggleUse"
      @read="readAgain"
      @edit="editSnippet"
      @picks="openImport($event.kind, $event)"
      @reconnect="openImport($event.kind, $event)"
      @delete="remove"
    />

    <Dialog
      ref="websiteDialog"
      :title="t('AI_AGENT.CONTENT.WEBSITE_DIALOG.TITLE')"
      :description="t('AI_AGENT.CONTENT.WEBSITE_DIALOG.HINT')"
      :confirm-button-label="t('AI_AGENT.CONTENT.WEBSITE_DIALOG.ADD')"
      :disable-confirm-button="!websiteUrl.trim()"
      :is-loading="isAddingWebsite"
      @confirm="addWebsite"
    >
      <Input
        v-model="websiteUrl"
        type="url"
        :aria-label="t('AI_AGENT.CONTENT.ADD.WEBSITE.TITLE')"
        :placeholder="t('AI_AGENT.CONTENT.WEBSITE_DIALOG.PLACEHOLDER')"
      />
    </Dialog>

    <ImportDialog
      v-if="importing"
      :key="importing.kind"
      :kind="importing.kind"
      :source="importing.source"
      @saved="importSaved"
      @close="importing = null"
    />

    <SnippetEditor
      v-if="editing"
      :key="editing.source?.id ?? editing.gapId ?? 'new'"
      :initial-title="editing.title"
      :initial-body="editing.body"
      :is-edit="!!editing.source"
      :error="snippetError"
      :is-saving="isSavingSnippet"
      @save="saveSnippet"
      @close="editing = null"
    />
  </div>
</template>
