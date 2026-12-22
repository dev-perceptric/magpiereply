<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { useAlert } from 'dashboard/composables';
import aiAgentAPI from 'dashboard/api/aiAgent';
import Button from 'dashboard/components-next/button/Button.vue';
import Input from 'dashboard/components-next/input/Input.vue';
import Spinner from 'dashboard/components-next/spinner/Spinner.vue';
import Switch from 'dashboard/components-next/switch/Switch.vue';
import { useChangeSet } from '../composables/useChangeSet';
import { BUILD_POLL_MS, ORIGIN_ICONS } from '../constants/drafting';
import { FILE_TYPES, SOURCES_POLL_MS } from '../constants/sources';
import BuildSourceRow from './BuildSourceRow.vue';
import ImportDialog from './ImportDialog.vue';
import SectionBranch from './SectionBranch.vue';
import SectionTitle from './SectionTitle.vue';

// Point Magpie at your content, press Build, and it drafts the whole setup for you to review.
const props = defineProps({
  // A build that was already under way when the page opened.
  running: { type: Object, default: null },
});
const { t } = useI18n();
const router = useRouter();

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
const isReading = computed(() =>
  sources.value.some(source => source.status === 'reading')
);

const websiteUrl = ref('');
const isAddingWebsite = ref(false);
const addWebsite = async () => {
  const url = websiteUrl.value.trim();
  if (!url) return;
  isAddingWebsite.value = true;
  try {
    await aiAgentAPI.addWebsite(url);
    websiteUrl.value = '';
    await loadSources();
  } catch (error) {
    useAlert(errorMessage(error));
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

// Build
const includeConversations = ref(false);
const usage = ref(null);
const isStarting = ref(false);
const startError = ref('');
const { set, pending, working, failed, error, follow } = useChangeSet();

const buildsLeft = computed(() =>
  Math.max(usage.value.builds_limit - usage.value.builds_used, 0)
);
const loadUsage = async () => {
  try {
    const { data } = await aiAgentAPI.aiUsage();
    usage.value = data;
  } catch {
    // Only the count under the button is missing; the agent still checks the limit.
    usage.value = null;
  }
};

const build = async () => {
  isStarting.value = true;
  startError.value = '';
  try {
    const { data } = await aiAgentAPI.startBuild({
      includeConversations: includeConversations.value,
    });
    follow(data.set, BUILD_POLL_MS);
    loadUsage();
  } catch (caught) {
    startError.value = errorMessage(caught);
  } finally {
    isStarting.value = false;
  }
};

const problem = computed(() => startError.value || error.value);
const foundNothing = computed(
  () => set.value?.status === 'ready' && !pending.value.length
);
const stages = computed(() => {
  const isDrafting = set.value?.stage === 'drafting';
  return [
    { key: 'READING', isDone: isDrafting, isCurrent: !isDrafting },
    { key: 'DRAFTING', isDone: false, isCurrent: isDrafting },
  ];
});
const openReview = () =>
  router.push({ name: 'ai_agent_review', params: { setId: set.value.id } });

watch(
  () => props.running,
  running => {
    if (running) follow(running, BUILD_POLL_MS);
  },
  { immediate: true }
);
onMounted(() => {
  loadSources();
  loadUsage();
});
onBeforeUnmount(() => {
  isGone = true;
  clearTimeout(timer);
});
</script>

<template>
  <section class="flex flex-col gap-2">
    <SectionTitle
      :icon="ORIGIN_ICONS.build"
      :title="t('AI_AGENT.BUILD.TITLE')"
    />
    <SectionBranch>
      <ul class="flex flex-col p-0 m-0 list-none divide-y divide-n-weak">
        <BuildSourceRow
          icon="i-lucide-globe"
          :title="t('AI_AGENT.BUILD.WEBSITE')"
          :sources="ofKind('website')"
          data-test="build-website"
        >
          <form class="flex items-start gap-2" @submit.prevent="addWebsite">
            <Input
              v-model="websiteUrl"
              type="url"
              size="sm"
              class="flex-1"
              :aria-label="t('AI_AGENT.BUILD.WEBSITE_ADDRESS')"
              :placeholder="t('AI_AGENT.CONTENT.WEBSITE_DIALOG.PLACEHOLDER')"
            />
            <Button
              type="submit"
              size="sm"
              variant="faded"
              color="slate"
              icon="i-lucide-plus"
              :label="t('AI_AGENT.BUILD.ADD')"
              :disabled="!websiteUrl.trim()"
              :is-loading="isAddingWebsite"
            />
          </form>
        </BuildSourceRow>
        <BuildSourceRow
          icon="i-lucide-file-up"
          :title="t('AI_AGENT.BUILD.FILES')"
          :sources="ofKind('file')"
          data-test="build-files"
        >
          <input
            ref="fileInput"
            type="file"
            multiple
            :accept="FILE_TYPES"
            :aria-label="t('AI_AGENT.BUILD.UPLOAD')"
            class="hidden"
            @change="uploadFiles"
          />
          <div>
            <Button
              size="sm"
              variant="faded"
              color="slate"
              icon="i-lucide-upload"
              :label="t('AI_AGENT.BUILD.UPLOAD')"
              :is-loading="isUploading"
              @click="fileInput.click()"
            />
          </div>
        </BuildSourceRow>
        <BuildSourceRow
          icon="i-lucide-book-open"
          :title="t('AI_AGENT.BUILD.HELP_CENTER')"
          :sources="ofKind('zendesk', 'intercom')"
          data-test="build-help_center"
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
              :label="t(`AI_AGENT.BUILD.CONNECT.${kind.toUpperCase()}`)"
              @click="importing = kind"
            />
          </div>
        </BuildSourceRow>
        <BuildSourceRow
          icon="i-lucide-shopping-bag"
          :title="t('AI_AGENT.BUILD.SHOPIFY')"
          :sources="ofKind('shopify')"
          data-test="build-shopify"
        >
          <div v-if="notConnected('shopify').length">
            <Button
              size="sm"
              variant="faded"
              color="slate"
              icon="i-lucide-plug"
              :label="t('AI_AGENT.BUILD.CONNECT.SHOPIFY')"
              @click="importing = 'shopify'"
            />
          </div>
        </BuildSourceRow>
      </ul>

      <div class="flex items-start gap-3">
        <Switch
          id="read-conversations"
          v-model="includeConversations"
          color="teal"
          class="mt-0.5"
          :aria-label="t('AI_AGENT.BUILD.CONVERSATIONS')"
          aria-describedby="read-conversations-help"
          :disabled="working"
        />
        <div class="flex flex-col gap-0.5">
          <p class="m-0 text-body-main font-medium text-n-slate-12 text-pretty">
            {{ t('AI_AGENT.BUILD.CONVERSATIONS') }}
          </p>
          <p
            id="read-conversations-help"
            class="m-0 text-body-main text-n-slate-11 text-pretty"
          >
            {{ t('AI_AGENT.BUILD.CONVERSATIONS_HELP') }}
          </p>
        </div>
      </div>

      <p
        v-if="problem"
        role="alert"
        class="m-0 text-body-main text-n-ruby-11 text-pretty"
      >
        {{ problem }}
      </p>

      <ol
        v-if="working"
        role="status"
        class="flex flex-col gap-2 p-0 m-0 list-none"
      >
        <li
          v-for="stage in stages"
          :key="stage.key"
          :aria-current="stage.isCurrent ? 'step' : undefined"
          class="flex items-center gap-2 text-body-main text-pretty"
          :class="stage.isCurrent ? 'text-n-slate-12' : 'text-n-slate-10'"
        >
          <Spinner v-if="stage.isCurrent" :size="16" />
          <span
            v-else
            class="size-4 shrink-0"
            :class="
              stage.isDone
                ? 'i-lucide-circle-check text-n-teal-10'
                : 'i-lucide-circle text-n-slate-8'
            "
            aria-hidden="true"
          />
          {{ t(`AI_AGENT.BUILD.STAGES.${stage.key}`) }}
        </li>
      </ol>
      <div v-else-if="pending.length">
        <Button
          color="teal"
          icon="i-lucide-list-checks"
          :label="
            t(
              'AI_AGENT.BUILD.REVIEW',
              { count: pending.length },
              pending.length
            )
          "
          @click="openReview"
        />
      </div>
      <template v-else>
        <p
          v-if="foundNothing"
          class="m-0 text-body-main text-n-slate-11 text-pretty"
        >
          {{ t('AI_AGENT.REVIEW.EMPTY') }}
        </p>
        <div class="flex flex-wrap items-center gap-3">
          <Button
            color="teal"
            :icon="failed ? 'i-lucide-refresh-cw' : ORIGIN_ICONS.build"
            :label="
              failed ? t('AI_AGENT.BUILD.TRY_AGAIN') : t('AI_AGENT.BUILD.TITLE')
            "
            :disabled="isReading"
            :is-loading="isStarting"
            @click="build"
          />
          <span
            v-if="usage"
            class="text-label-small text-n-slate-11 text-pretty"
          >
            {{ t('AI_AGENT.BUILD.LEFT', { n: buildsLeft }, buildsLeft) }}
          </span>
        </div>
      </template>
    </SectionBranch>

    <ImportDialog
      v-if="importing"
      :key="importing"
      :kind="importing"
      @saved="importSaved"
      @close="importing = null"
    />
  </section>
</template>
