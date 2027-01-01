<script setup>
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useAlert } from 'dashboard/composables';
import { copyTextToClipboard } from 'shared/helpers/clipboard';
import { useBranding } from 'shared/composables/useBranding';
import aiAgentAPI from 'dashboard/api/aiAgent';
import mcpConnectionsAPI from 'dashboard/api/mcpConnections';
import Button from 'dashboard/components-next/button/Button.vue';
import Dialog from 'dashboard/components-next/dialog/Dialog.vue';
import Input from 'dashboard/components-next/input/Input.vue';
import MenuSelect from './MenuSelect.vue';
import CopyBlock from './train-with-ai/CopyBlock.vue';
import {
  DEFAULT_MCP_KEY_DAYS,
  MAX_MCP_KEY_NAME,
  MCP_KEY_DAYS,
} from '../constants/limits';

// Keys for connecting Claude or another AI app over MCP. Such an app can read the setup and, at most, suggest changes.
const { t, locale } = useI18n();
const { replaceInstallationName } = useBranding();

const keys = ref([]);
const error = ref('');
const isNaming = ref(false);
const name = ref('');
const days = ref(DEFAULT_MCP_KEY_DAYS);
const access = ref('suggest');
const isCreating = ref(false);
// The key just made: { secret, url }. The secret is never sent again.
const created = ref(null);
const revoking = ref(null);
const isRevoking = ref(false);
const revokeDialog = ref(null);
// Where an AI app can sign in without a key. Empty while that's off.
const signInUrl = ref('');

const errorMessage = caught =>
  caught?.response?.data?.error || t('AI_AGENT.DRAFTING.ERROR');
const day = date =>
  new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium' }).format(
    new Date(date)
  );
const usedText = key =>
  key.last_used_at
    ? t('AI_AGENT.MCP.LAST_USED', { date: day(key.last_used_at) })
    : t('AI_AGENT.MCP.NEVER_USED');

const createdText = key =>
  key.created_by
    ? t('AI_AGENT.MCP.CREATED_BY', {
        date: day(key.created_at),
        name: key.created_by,
      })
    : t('AI_AGENT.MCP.CREATED', { date: day(key.created_at) });
const isExpired = key => new Date(key.expires_at) <= new Date();
const expiryText = key =>
  t(isExpired(key) ? 'AI_AGENT.MCP.EXPIRED' : 'AI_AGENT.MCP.EXPIRES', {
    date: day(key.expires_at),
  });
const accessText = key => t(`AI_AGENT.MCP.ACCESS.${key.toUpperCase()}`);
const accessOptions = computed(() =>
  ['read', 'suggest'].map(value => ({ value, label: accessText(value) }))
);
const daysOptions = computed(() =>
  MCP_KEY_DAYS.map(value => ({
    value,
    label: t('AI_AGENT.MCP.DAYS', { days: value }),
  }))
);

const canCreate = computed(() => {
  const { length } = name.value.trim();
  return length > 0 && length <= MAX_MCP_KEY_NAME;
});

const startNaming = () => {
  created.value = null;
  error.value = '';
  name.value = '';
  days.value = DEFAULT_MCP_KEY_DAYS;
  access.value = 'suggest';
  isNaming.value = true;
};
const createKey = async () => {
  if (!canCreate.value) return;
  isCreating.value = true;
  error.value = '';
  try {
    const { data } = await aiAgentAPI.createMcpKey({
      name: name.value.trim(),
      days: days.value,
      access: access.value,
    });
    keys.value = [data.key, ...keys.value];
    created.value = { secret: data.secret, url: data.url };
    isNaming.value = false;
  } catch (caught) {
    error.value = errorMessage(caught);
  } finally {
    isCreating.value = false;
  }
};

const createdFields = computed(() => [
  { key: 'KEY', icon: 'i-lucide-key-round', value: created.value.secret },
  { key: 'ADDRESS', icon: 'i-lucide-link', value: created.value.url },
]);
const copy = async value => {
  await copyTextToClipboard(value);
  useAlert(t('AI_AGENT.MCP.COPIED'));
};

const askRevoke = key => {
  error.value = '';
  revoking.value = key;
  revokeDialog.value?.open();
};
const revoke = async () => {
  const { id } = revoking.value;
  isRevoking.value = true;
  try {
    await aiAgentAPI.revokeMcpKey(id);
    keys.value = keys.value.filter(key => key.id !== id);
  } catch (caught) {
    error.value = errorMessage(caught);
  } finally {
    isRevoking.value = false;
    revokeDialog.value?.close();
  }
};

const loadKeys = async () => {
  try {
    const { data } = await aiAgentAPI.mcpKeys();
    keys.value = data.keys;
  } catch (caught) {
    error.value = errorMessage(caught);
  }
};
const loadSignInUrl = async () => {
  try {
    const { data } = await mcpConnectionsAPI.get();
    if (data.enabled) signInUrl.value = data.url;
  } catch {
    // Keys still work, so the card stays as it is without signing in.
    signInUrl.value = '';
  }
};

onMounted(() => {
  loadKeys();
  loadSignInUrl();
});
</script>

<template>
  <div class="flex flex-col gap-4">
    <p class="m-0 text-body-main text-n-slate-11 text-pretty">
      {{ t('AI_AGENT.MCP.HELP') }}
    </p>
    <template v-if="signInUrl">
      <CopyBlock
        :text="signInUrl"
        :label="t('AI_AGENT.TRAIN_WITH_AI.CONNECT.ADDRESS_LABEL')"
        :copy-label="t('AI_AGENT.MCP.COPY.ADDRESS')"
      />
      <p class="m-0 text-body-main text-n-slate-11 text-pretty">
        {{ replaceInstallationName(t('AI_AGENT.MCP.SIGN_IN')) }}
      </p>
    </template>
    <ul
      v-if="keys.length"
      class="flex flex-col p-0 m-0 list-none divide-y divide-n-weak"
    >
      <li
        v-for="key in keys"
        :key="key.id"
        class="flex items-center gap-3 py-2"
        data-test="mcp-key"
      >
        <div class="flex flex-col flex-1 min-w-0">
          <span class="text-body-main font-medium text-n-slate-12 break-words">
            {{ key.name }}
          </span>
          <span
            class="flex flex-wrap gap-x-3 text-label-small text-n-slate-11 text-pretty"
          >
            <span>{{ accessText(key.access) }}</span>
            <span>{{ createdText(key) }}</span>
            <span>{{ usedText(key) }}</span>
            <span :class="{ 'text-n-ruby-11': isExpired(key) }">
              {{ expiryText(key) }}
            </span>
          </span>
        </div>
        <Button
          size="sm"
          variant="ghost"
          color="ruby"
          :label="t('AI_AGENT.MCP.REVOKE')"
          :aria-label="t('AI_AGENT.MCP.REVOKE_LABEL', { name: key.name })"
          @click="askRevoke(key)"
        />
      </li>
    </ul>
    <p
      v-if="error"
      role="alert"
      class="m-0 text-body-main text-n-ruby-11 text-pretty"
    >
      {{ error }}
    </p>

    <div
      v-if="created"
      class="flex flex-col gap-3 p-4 rounded-lg bg-n-alpha-1"
      role="status"
    >
      <p class="m-0 text-body-main font-medium text-n-slate-12 text-pretty">
        {{ t('AI_AGENT.MCP.COPY_NOW') }}
      </p>
      <p class="m-0 text-body-main text-n-slate-11 text-pretty">
        {{ t('AI_AGENT.MCP.SAFETY') }}
      </p>
      <div
        v-for="field in createdFields"
        :key="field.key"
        class="flex flex-wrap items-center gap-2"
      >
        <span
          :class="field.icon"
          class="size-4 shrink-0 text-n-teal-10"
          aria-hidden="true"
        />
        <code
          class="flex-1 min-w-0 font-mono text-label-small text-n-slate-12 break-all"
        >
          {{ field.value }}
        </code>
        <Button
          size="sm"
          variant="faded"
          color="slate"
          icon="i-lucide-copy"
          :label="t(`AI_AGENT.MCP.COPY.${field.key}`)"
          @click="copy(field.value)"
        />
      </div>
      <Button
        size="sm"
        color="teal"
        class="self-start"
        :label="t('AI_AGENT.MCP.DONE')"
        @click="created = null"
      />
    </div>
    <form
      v-else-if="isNaming"
      class="flex flex-wrap items-end gap-2"
      data-test="mcp-name"
      @submit.prevent="createKey"
    >
      <Input
        v-model="name"
        autofocus
        class="flex-1 min-w-48"
        :label="t('AI_AGENT.MCP.NAME')"
        :placeholder="t('AI_AGENT.MCP.NAME_PLACEHOLDER')"
      />
      <MenuSelect
        v-model="access"
        name="mcp-access"
        tall
        :options="accessOptions"
        :aria-label="t('AI_AGENT.MCP.ACCESS_LABEL')"
      />
      <MenuSelect
        v-model="days"
        name="mcp-days"
        tall
        :options="daysOptions"
        :aria-label="t('AI_AGENT.MCP.DAYS_LABEL')"
      />
      <Button
        type="button"
        variant="faded"
        color="slate"
        :label="t('AI_AGENT.MCP.CANCEL')"
        @click="isNaming = false"
      />
      <Button
        type="submit"
        color="teal"
        :label="t('AI_AGENT.MCP.CREATE')"
        :disabled="!canCreate"
        :is-loading="isCreating"
      />
    </form>
    <Button
      v-else
      size="sm"
      variant="faded"
      color="teal"
      icon="i-lucide-key-round"
      class="self-start"
      :label="t('AI_AGENT.MCP.CREATE')"
      @click="startNaming"
    />

    <Dialog
      ref="revokeDialog"
      type="alert"
      :title="t('AI_AGENT.MCP.REVOKE_TITLE')"
      :description="t('AI_AGENT.MCP.REVOKE_BODY', { name: revoking?.name })"
      :confirm-button-label="t('AI_AGENT.MCP.REVOKE_CONFIRM')"
      :is-loading="isRevoking"
      @confirm="revoke"
    />
  </div>
</template>
