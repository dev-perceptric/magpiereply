<script setup>
import { computed, inject, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import googleClient from 'dashboard/api/channel/googleClient';
import microsoftClient from 'dashboard/api/channel/microsoftClient';
import Button from 'dashboard/components-next/button/Button.vue';
import Input from 'dashboard/components-next/input/Input.vue';
import WizardChoice from '../../aiAgent/components/wizard/WizardChoice.vue';
import WizardPage from '../../aiAgent/components/wizard/WizardPage.vue';
import WizardError from '../../aiAgent/components/setup/WizardError.vue';
import { MAIL_PROVIDERS } from '../constants/mailProviders';
import { guessProvider, mailServersFor } from '../helpers/mailProviders';
import MailChecks from './MailChecks.vue';

const emit = defineEmits(['next']);
const { t, te } = useI18n();
const { inbox, address, checks, connectMailbox } = inject('setupWizard');

const COPY = 'CHANNELS_PAGE.WIZARD.MAILBOX';
// Set when this server has its own app there, so people sign in on Google's or Microsoft's page.
const SIGN_INS = {
  google: window.chatwootConfig?.gmailInboxSignInEnabled && googleClient,
  microsoft: window.chatwootConfig?.azureAppId && microsoftClient,
};
const isLocked = name => name === 'microsoft' && !SIGN_INS.microsoft;

const provider = ref('');
const servers = ref(mailServersFor('other', address.value));
const password = ref('');
const areServersOpen = ref(false);
const error = ref('');
const canGoOn = ref(false);
const isConnecting = ref(false);

const choose = name => {
  provider.value = name;
  error.value = '';
  canGoOn.value = false;
  if (!SIGN_INS[name]) servers.value = mailServersFor(name, address.value);
  areServersOpen.value = name === 'other';
};
const guessed = guessProvider(address.value, inbox.value?.imap_address);
if (guessed && !isLocked(guessed)) choose(guessed);

const signIn = computed(() => SIGN_INS[provider.value]);
const nameOf = name => t(`${COPY}.PROVIDERS.${name.toUpperCase()}.NAME`);
const steps = computed(() =>
  ['FIRST', 'SECOND', 'THIRD']
    .map(step => `${COPY}.PROVIDERS.${provider.value.toUpperCase()}.${step}`)
    .filter(key => te(key, 'en'))
    .map(key => t(key, { email: address.value }))
);
const passwordPage = computed(
  () => MAIL_PROVIDERS[provider.value]?.passwordPage
);
const isReady = computed(() => {
  if (signIn.value) return true;
  const { login, imapHost, imapPort, smtpHost, smtpPort } = servers.value;
  return [password.value, login, imapHost, imapPort, smtpHost, smtpPort].every(
    value => String(value).trim()
  );
});

const openSignIn = async () => {
  try {
    const { data } = await signIn.value.generateAuthorization({
      email: address.value,
    });
    window.location.href = data.url;
  } catch {
    error.value = t('AI_AGENT.SETUP_WIZARD.ERROR');
  }
};

const reasonFor = ({ failed, error: reason }) => {
  if (failed === 'receive') return t(`${COPY}.RECEIVE_FAILED`, { reason });
  if (failed === 'send') return t(`${COPY}.SEND_FAILED`, { reason });
  return /taken/i.test(reason)
    ? t(`${COPY}.TAKEN`, { email: address.value })
    : reason || t('AI_AGENT.SETUP_WIZARD.ERROR');
};

const connectWithPassword = async () => {
  const { imapPort, smtpPort } = servers.value;
  const trimmed = Object.fromEntries(
    ['login', 'imapHost', 'smtpHost'].map(key => [
      key,
      servers.value[key].trim(),
    ])
  );
  const result = await connectMailbox({
    ...trimmed,
    imapPort: Number(imapPort),
    smtpPort: Number(smtpPort),
    // Google shows app passwords in groups of four, and the spaces aren't part of it.
    password:
      provider.value === 'google'
        ? password.value.replace(/\s/g, '')
        : password.value,
  });
  if (!result.failed) {
    emit('next');
    return;
  }
  error.value = reasonFor(result);
  canGoOn.value = result.failed === 'send';
};

const connect = async () => {
  if (!isReady.value || isConnecting.value) return;
  isConnecting.value = true;
  error.value = '';
  canGoOn.value = false;
  await (signIn.value ? openSignIn() : connectWithPassword());
  isConnecting.value = false;
};

const connectLabel = computed(() => {
  if (!signIn.value) return t(`${COPY}.CONNECT`);
  return provider.value === 'google'
    ? t(`${COPY}.SIGN_IN_GOOGLE`)
    : t(`${COPY}.SIGN_IN_MICROSOFT`);
});
</script>

<template>
  <WizardPage
    :title="t(`${COPY}.TITLE`, { email: address })"
    :help="t(`${COPY}.HELP`)"
  >
    <div
      role="radiogroup"
      :aria-label="t(`${COPY}.PROVIDER`)"
      class="grid gap-2.5 sm:grid-cols-2"
    >
      <WizardChoice
        v-for="(item, name) in MAIL_PROVIDERS"
        :key="name"
        :class="{ 'sm:col-span-2': name === 'microsoft' }"
        :icon="item.icon"
        :title="nameOf(name)"
        :help="
          isLocked(name)
            ? t(`${COPY}.PROVIDERS.MICROSOFT.LOCKED`)
            : t(`${COPY}.PROVIDERS.${name.toUpperCase()}.HELP`)
        "
        :chosen="provider === name"
        :locked="isLocked(name)"
        @choose="choose(name)"
      />
    </div>
    <template v-if="provider && !signIn">
      <ol class="flex flex-col gap-2.5 p-0 m-0 list-none reset-base">
        <li
          v-for="(text, index) in steps"
          :key="text"
          class="flex items-start gap-2.5 text-base text-n-slate-12 text-pretty"
        >
          <span
            aria-hidden="true"
            class="grid rounded-full place-content-center size-6 shrink-0 text-label-small bg-n-teal-3 text-n-teal-11"
          >
            {{ index + 1 }}
          </span>
          {{ text }}
        </li>
      </ol>
      <a
        v-if="passwordPage"
        :href="passwordPage"
        target="_blank"
        rel="noopener noreferrer"
        class="inline-flex items-center self-start gap-1.5 font-medium text-body-main text-n-teal-11 hover:underline"
      >
        {{ t(`${COPY}.OPEN_PASSWORDS`) }}
        <span class="i-lucide-external-link size-4" aria-hidden="true" />
      </a>
      <Input
        v-model="password"
        name="password"
        type="password"
        autocomplete="off"
        :label="
          passwordPage ? t(`${COPY}.APP_PASSWORD`) : t(`${COPY}.PASSWORD`)
        "
        custom-input-class="!h-12 !text-base"
        @enter="connect"
      />
      <div class="flex flex-col gap-3">
        <button
          type="button"
          :aria-expanded="areServersOpen"
          class="flex items-center self-start gap-1.5 p-0 rounded font-medium text-body-main text-n-slate-11 hover:text-n-slate-12 focus-visible:outline focus-visible:outline-2 focus-visible:outline-n-teal-9"
          @click="areServersOpen = !areServersOpen"
        >
          <span
            class="transition-transform duration-150 i-lucide-chevron-right size-4 rtl:rotate-180"
            :class="{ 'rotate-90 rtl:rotate-90': areServersOpen }"
            aria-hidden="true"
          />
          {{ t(`${COPY}.SERVERS`) }}
        </button>
        <div
          v-if="areServersOpen"
          class="grid gap-3 sm:grid-cols-[minmax(0,1fr)_9rem]"
        >
          <Input
            v-model="servers.imapHost"
            name="imap-host"
            :label="t(`${COPY}.IMAP_HOST`)"
            :placeholder="t(`${COPY}.HOST_PLACEHOLDER`)"
          />
          <Input
            v-model="servers.imapPort"
            name="imap-port"
            type="number"
            :label="t(`${COPY}.IMAP_PORT`)"
          />
          <Input
            v-model="servers.smtpHost"
            name="smtp-host"
            :label="t(`${COPY}.SMTP_HOST`)"
            :placeholder="t(`${COPY}.HOST_PLACEHOLDER`)"
          />
          <Input
            v-model="servers.smtpPort"
            name="smtp-port"
            type="number"
            :label="t(`${COPY}.SMTP_PORT`)"
          />
          <Input
            v-model="servers.login"
            name="login"
            class="sm:col-span-2"
            :label="t(`${COPY}.LOGIN`)"
          />
        </div>
      </div>
      <p class="m-0 text-body-main text-n-slate-11 text-pretty">
        {{ t(`${COPY}.NOTE`) }}
      </p>
    </template>
    <WizardError v-if="error" :message="error" />
    <p v-if="canGoOn" class="m-0 text-body-main text-n-slate-11 text-pretty">
      {{ t(`${COPY}.GO_ON_HELP`, { email: address }) }}
    </p>
    <template #actions>
      <Button
        color="teal"
        size="lg"
        :label="connectLabel"
        :disabled="!provider || !isReady"
        :is-loading="isConnecting"
        @click="connect"
      />
      <Button
        v-if="canGoOn"
        variant="link"
        color="slate"
        :label="t(`${COPY}.GO_ON`)"
        @click="emit('next')"
      />
    </template>
    <template #stage>
      <MailChecks :checks="checks" />
    </template>
  </WizardPage>
</template>
