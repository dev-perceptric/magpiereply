<script setup>
import { inject, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useAlert } from 'dashboard/composables';
import aiAgentAPI from 'dashboard/api/aiAgent';
import Button from 'dashboard/components-next/button/Button.vue';
import Dialog from 'dashboard/components-next/dialog/Dialog.vue';
import Input from 'dashboard/components-next/input/Input.vue';
import Switch from 'dashboard/components-next/switch/Switch.vue';
import { FILE_TYPES, SOURCES_POLL_MS } from '../constants/sources';
import { toWebsiteUrl } from '../helpers/websiteAddress';
import SetUpSourceRow from './SetUpSourceRow.vue';
import ImportDialog from './ImportDialog.vue';

// Where Magpie learns the business: its website, files, help center and shop.
const props = defineProps({
  // Before that there's no agent to keep content for, so only the website shows. Setting up connects it.
  isConnected: { type: Boolean, default: true },
});
const { t } = useI18n();
const { reloadNeeds } = inject('aiAgent');

const errorMessage = error =>
  error?.response?.data?.error || t('AI_AGENT.CONTENT.ERROR');

// Content
const sources = ref([]);
const portals = ref([]);
let timer = null;
let isGone = false;

const loadSources = async () => {
  clearTimeout(timer);
  try {
    const { data } = await aiAgentAPI.sources();
    sources.value = data.sources;
    portals.value = data.portals ?? [];
  } catch (error) {
    useAlert(errorMessage(error));
    return;
  }
  if (!isGone && sources.value.some(source => source.status === 'reading')) {
    timer = setTimeout(loadSources, SOURCES_POLL_MS);
  }
};
const ofKind = (...kinds) =>
  sources.value.filter(source => kinds.includes(source.kind));

const websiteUrl = ref('');
const isAddingWebsite = ref(false);
const addWebsite = async () => {
  const typed = websiteUrl.value.trim();
  if (!typed) return false;
  const url = toWebsiteUrl(typed) || typed;
  isAddingWebsite.value = true;
  try {
    await aiAgentAPI.addWebsite(url);
    websiteUrl.value = '';
    await loadSources();
    return true;
  } catch (error) {
    useAlert(errorMessage(error));
    return false;
  } finally {
    isAddingWebsite.value = false;
  }
};

const fileInput = ref(null);
const isUploading = ref(false);
const uploadFiles = async event => {
  const files = [...event.target.files];
  event.target.value = '';
  isUploading.value = true;
  const uploads = await Promise.allSettled(
    files.map(file => aiAgentAPI.addFile(file))
  );
  isUploading.value = false;
  uploads
    .filter(upload => upload.status === 'rejected')
    .forEach(upload => useAlert(errorMessage(upload.reason)));
  await loadSources();
};

const deleteDialog = ref(null);
const deleting = ref(null);
const isDeleting = ref(false);
const askDelete = source => {
  deleting.value = source;
  deleteDialog.value.open();
};
const confirmDelete = async () => {
  isDeleting.value = true;
  try {
    await aiAgentAPI.removeSource(deleting.value.id);
    deleteDialog.value.close();
    reloadNeeds();
    await loadSources();
  } catch (error) {
    useAlert(errorMessage(error));
  } finally {
    isDeleting.value = false;
  }
};

const setPortalUse = async (portal, use) => {
  const mark = value => {
    portals.value = portals.value.map(item =>
      item.slug === portal.slug ? { ...item, use_for_magpie: value } : item
    );
  };
  mark(use);
  try {
    await aiAgentAPI.setPortalUse(portal.slug, use);
  } catch (error) {
    mark(portal.use_for_magpie);
    useAlert(errorMessage(error));
  }
};

// The kind of import whose dialog is open. A sign-in finishes on the Content page.
const importing = ref(null);
const importSaved = () => {
  importing.value = null;
  loadSources();
};
const notConnected = (...kinds) => kinds.filter(kind => !ofKind(kind).length);

// The address still in the box, so pressing Set up doesn't need Add first. Takes what saves it, for an account with
// no agent yet. Answers whether to go on.
const saveTyped = async save => {
  if (!websiteUrl.value.trim()) return true;
  if (!save) return addWebsite();
  isAddingWebsite.value = true;
  const { isSaved, isBadAddress, error } = await save(websiteUrl.value);
  isAddingWebsite.value = false;
  if (isSaved) websiteUrl.value = '';
  else {
    useAlert(
      isBadAddress
        ? t('AI_AGENT.SETUP_WIZARD.WEBSITE.INVALID')
        : error || t('AI_AGENT.CONTENT.ERROR')
    );
  }
  return isSaved;
};
defineExpose({ saveTyped });

watch(
  () => props.isConnected,
  isConnected => isConnected && loadSources()
);
onMounted(() => props.isConnected && loadSources());
onBeforeUnmount(() => {
  isGone = true;
  clearTimeout(timer);
});
</script>

<template>
  <div class="flex flex-col">
    <ul class="flex flex-col p-0 m-0 list-none divide-y divide-n-weak">
      <SetUpSourceRow
        icon="i-lucide-globe"
        :title="t('AI_AGENT.SET_UP.WEBSITE')"
        :sources="ofKind('website')"
        data-test="source-website"
        @delete="askDelete"
      >
        <form class="flex items-start gap-2" @submit.prevent="addWebsite">
          <Input
            v-model="websiteUrl"
            inputmode="url"
            size="sm"
            class="flex-1"
            :aria-label="t('AI_AGENT.SET_UP.WEBSITE_ADDRESS')"
            :placeholder="t('AI_AGENT.CONTENT.WEBSITE_DIALOG.PLACEHOLDER')"
          />
          <Button
            type="submit"
            size="sm"
            variant="faded"
            color="slate"
            icon="i-lucide-plus"
            :label="t('AI_AGENT.SET_UP.ADD')"
            :disabled="!websiteUrl.trim()"
            :is-loading="isAddingWebsite"
          />
        </form>
      </SetUpSourceRow>
      <template v-if="isConnected">
        <SetUpSourceRow
          icon="i-lucide-file-up"
          :title="t('AI_AGENT.SET_UP.FILES')"
          :sources="ofKind('file')"
          data-test="source-files"
          @delete="askDelete"
        >
          <input
            ref="fileInput"
            type="file"
            multiple
            :accept="FILE_TYPES"
            :aria-label="t('AI_AGENT.SET_UP.UPLOAD')"
            class="hidden"
            @change="uploadFiles"
          />
          <div>
            <Button
              size="sm"
              variant="faded"
              color="slate"
              icon="i-lucide-upload"
              :label="t('AI_AGENT.SET_UP.UPLOAD')"
              :is-loading="isUploading"
              @click="fileInput.click()"
            />
          </div>
        </SetUpSourceRow>
        <SetUpSourceRow
          icon="i-lucide-book-open"
          :title="t('AI_AGENT.SET_UP.HELP_CENTER')"
          :sources="ofKind('zendesk', 'intercom')"
          data-test="source-help_center"
          @delete="askDelete"
        >
          <div
            v-for="portal in portals"
            :key="portal.slug"
            class="flex items-center gap-2 text-body-main text-n-slate-12"
          >
            <Switch
              color="teal"
              :model-value="portal.use_for_magpie"
              :aria-label="
                t('AI_AGENT.CONTENT.SOURCES.USE_LABEL', { title: portal.name })
              "
              @update:model-value="setPortalUse(portal, $event)"
            />
            {{ portal.name }}
          </div>
          <div class="flex flex-wrap gap-2">
            <Button
              v-for="kind in notConnected('zendesk', 'intercom')"
              :key="kind"
              size="sm"
              variant="faded"
              color="slate"
              icon="i-lucide-plug"
              :label="t(`AI_AGENT.SET_UP.CONNECT.${kind.toUpperCase()}`)"
              @click="importing = kind"
            />
          </div>
        </SetUpSourceRow>
        <SetUpSourceRow
          icon="i-lucide-shopping-bag"
          :title="t('AI_AGENT.SET_UP.SHOPIFY')"
          :sources="ofKind('shopify')"
          data-test="source-shopify"
          @delete="askDelete"
        >
          <div v-if="notConnected('shopify').length">
            <Button
              size="sm"
              variant="faded"
              color="slate"
              icon="i-lucide-plug"
              :label="t('AI_AGENT.SET_UP.CONNECT.SHOPIFY')"
              @click="importing = 'shopify'"
            />
          </div>
        </SetUpSourceRow>
      </template>
    </ul>

    <Dialog
      ref="deleteDialog"
      type="alert"
      :title="
        t('AI_AGENT.CONTENT.SOURCES.DELETE_TITLE', {
          title: deleting?.title || deleting?.name,
        })
      "
      :confirm-button-label="t('AI_AGENT.CONTENT.SOURCES.DELETE')"
      :is-loading="isDeleting"
      @confirm="confirmDelete"
    />
    <ImportDialog
      v-if="importing"
      :key="importing"
      :kind="importing"
      @saved="importSaved"
      @close="importing = null"
    />
  </div>
</template>
