import { computed, ref } from 'vue';
import aiAgentAPI from 'dashboard/api/aiAgent';
import { useMapGetter, useStore } from 'dashboard/composables/store';
import { INBOX_TYPES } from 'dashboard/helper/inbox';
import { SITE_BUILDERS } from '../../aiAgent/constants/setupWizard';
import { createWebsiteInbox, joinInbox } from '../../aiAgent/helpers/newInbox';
import { hostOf, toWebsiteUrl } from '../../aiAgent/helpers/websiteAddress';
import {
  DONE_STEP,
  KIND_STEPS,
  REPLIES_STEP,
} from '../constants/channelWizard';
import {
  domainOf,
  inboxNameFor,
  isEmailAddress,
} from '../helpers/mailProviders';

const TYPES = { website: INBOX_TYPES.WEB, email: INBOX_TYPES.EMAIL };
// This port is encrypted from the start; the others switch to encryption after connecting.
const ENCRYPTED_SMTP_PORT = 465;

// What the Add a channel wizard knows and does. It hands the install and replies steps the same names
// useSetupWizard does, because both wizards share those two.
export function useChannelWizard(accountId, kind) {
  const store = useStore();
  const inboxes = useMapGetter('inboxes/getInboxes');
  const getAccount = useMapGetter('accounts/getAccount');
  const userId = useMapGetter('getCurrentUserID');

  const agent = ref({});
  const hasAgent = ref(false);
  const inboxId = ref(null);
  // The website or email address, as the person typed it.
  const address = ref('');
  const checks = ref({ receive: 'waiting', send: 'waiting' });
  const builder = ref(SITE_BUILDERS[0]);
  const isSeen = ref(false);
  // Turning Magpie on here never publishes anything, so there's nothing to say about it.
  const hasOtherChanges = ref(false);

  const ours = computed(() =>
    inboxes.value.filter(item => item.channel_type === TYPES[kind])
  );
  const inbox = computed(
    () => ours.value.find(item => item.id === inboxId.value) ?? null
  );
  const mode = computed(
    () =>
      agent.value.inboxes?.find(item => item.inbox_id === inboxId.value)
        ?.mode ?? 'off'
  );
  const steps = computed(() =>
    hasAgent.value ? [...KIND_STEPS[kind], REPLIES_STEP] : KIND_STEPS[kind]
  );

  const refreshAgent = async () => {
    try {
      const { data } = await aiAgentAPI.show();
      agent.value = data;
      hasAgent.value = data.available !== false;
    } catch {
      // Channels work without the agent.
      hasAgent.value = false;
    }
  };

  // Saving a new inbox as off connects the account to the agent and keeps Magpie quiet until the replies step.
  const connectAgent = async () => {
    if (!hasAgent.value || agent.value.connected) return;
    await aiAgentAPI
      .updateInbox(inboxId.value, { mode: 'off' })
      .catch(() => {});
    await refreshAgent();
  };

  const canReceive = item =>
    Boolean(item?.imap_enabled || item?.forwarding_enabled || item?.provider);

  const load = async savedId => {
    await Promise.all([refreshAgent(), store.dispatch('inboxes/get')]);
    inboxId.value = ours.value.find(item => item.id === savedId)?.id ?? null;
    address.value = inbox.value?.email || inbox.value?.website_url || '';
    if (inbox.value?.imap_enabled) checks.value.receive = 'ok';
    if (inbox.value?.smtp_enabled) checks.value.send = 'ok';
  };

  const canOpen = step => {
    if (step === 'address') return true;
    if (step === 'mailbox') return isEmailAddress(address.value);
    if (step !== DONE_STEP && !steps.value.includes(step)) return false;
    return kind === 'email' ? canReceive(inbox.value) : Boolean(inbox.value);
  };

  const saveWebsite = async typed => {
    const url = toWebsiteUrl(typed);
    if (!url) return { isSaved: false, isBadAddress: true };
    address.value = typed.trim();
    try {
      const known = ours.value.find(
        item => hostOf(item.website_url) === hostOf(url)
      );
      inboxId.value = (
        known ?? (await createWebsiteInbox(store, userId.value, url))
      ).id;
      await connectAgent();
      return { isSaved: true };
    } catch (error) {
      return { isSaved: false, error: error.message };
    }
  };

  // Nothing is made yet: a mistyped address costs nothing until the mailbox connects.
  const saveEmail = typed => {
    if (!isEmailAddress(typed)) return { isSaved: false, isBadAddress: true };
    address.value = typed.trim().toLowerCase();
    const known = ours.value.find(
      item => item.email?.toLowerCase() === address.value
    );
    if (known) inboxId.value = known.id;
    return { isSaved: true };
  };

  // Two presses of a button join the save under way, so one address never gets two inboxes.
  let saving = null;
  const saveAddress = typed => {
    saving ??= Promise.resolve(
      kind === 'email' ? saveEmail(typed) : saveWebsite(typed)
    ).finally(() => {
      saving = null;
    });
    return saving;
  };

  const createEmailInbox = async () => {
    const { id } = await store.dispatch('inboxes/createChannel', {
      name: inboxNameFor(address.value),
      // Customers see this name on the emails you send.
      business_name: getAccount.value(accountId)?.name,
      channel: { type: 'email', email: address.value },
    });
    inboxId.value = id;
    await joinInbox(id, userId.value);
  };

  // The server signs in to the mailbox before it saves, so each of these fails when the details are wrong.
  const checkReceiving = ({ login, password, imapHost, imapPort }) =>
    store.dispatch('inboxes/updateInboxIMAP', {
      id: inboxId.value,
      channel: {
        email: address.value,
        imap_enabled: true,
        imap_address: imapHost,
        imap_port: imapPort,
        imap_login: login,
        imap_password: password,
        imap_enable_ssl: true,
        imap_authentication: 'plain',
      },
    });
  const checkSending = ({ login, password, smtpHost, smtpPort }) => {
    const isEncrypted = smtpPort === ENCRYPTED_SMTP_PORT;
    return store.dispatch('inboxes/updateInboxSMTP', {
      id: inboxId.value,
      channel: {
        smtp_enabled: true,
        smtp_address: smtpHost,
        smtp_port: smtpPort,
        smtp_login: login,
        smtp_password: password,
        smtp_domain: domainOf(address.value),
        smtp_enable_ssl_tls: isEncrypted,
        smtp_enable_starttls_auto: !isEncrypted,
        smtp_openssl_verify_mode: 'peer',
        smtp_authentication: 'login',
      },
    });
  };

  const runCheck = async (name, check) => {
    checks.value = { ...checks.value, [name]: 'checking' };
    try {
      await check();
      checks.value = { ...checks.value, [name]: 'ok' };
      return null;
    } catch (error) {
      checks.value = { ...checks.value, [name]: 'failed' };
      return { failed: name, error: error.message };
    }
  };

  // Gives { failed: 'create' | 'receive' | 'send', error }, or {} when everything works.
  const connectMailbox = async details => {
    checks.value = { receive: 'waiting', send: 'waiting' };
    try {
      if (!inbox.value) await createEmailInbox();
    } catch (error) {
      return { failed: 'create', error: error.message };
    }
    await connectAgent();
    return (
      (await runCheck('receive', () => checkReceiving(details))) ??
      (await runCheck('send', () => checkSending(details))) ??
      {}
    );
  };

  const turnOn = async chosenMode => {
    await aiAgentAPI.updateInbox(inboxId.value, { mode: chosenMode });
    await refreshAgent();
    return { isPublished: true };
  };

  return {
    kind,
    inbox,
    address,
    checks,
    mode,
    builder,
    isSeen,
    hasOtherChanges,
    steps,
    load,
    canOpen,
    saveAddress,
    connectMailbox,
    turnOn,
  };
}
