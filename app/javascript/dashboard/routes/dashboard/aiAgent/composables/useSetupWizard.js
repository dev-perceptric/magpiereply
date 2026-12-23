import { computed, onBeforeUnmount, ref } from 'vue';
import aiAgentAPI from 'dashboard/api/aiAgent';
import InboxMembersAPI from 'dashboard/api/inboxMembers';
import { useMapGetter, useStore } from 'dashboard/composables/store';
import {
  DONE_STEP,
  SITE_BUILDERS,
  WIDGET_COLOR,
  WIZARD_STEPS,
} from '../constants/setupWizard';
import { SOURCES_POLL_MS } from '../constants/sources';
import { readSetupProgress } from '../helpers/setupProgress';
import { hostOf, toWebsiteUrl } from '../helpers/websiteAddress';

const messageOf = error => error?.response?.data?.error || error?.message || '';

// What the setup wizard knows and does. Every step saves to the same place as the AI Agent pages, so anything
// chosen here can be changed there.
export function useSetupWizard(accountId) {
  const store = useStore();
  const inboxes = useMapGetter('inboxes/getInboxes');
  const getAccount = useMapGetter('accounts/getAccount');
  const userId = useMapGetter('getCurrentUserID');

  const isAvailable = ref(true);
  const agent = ref({});
  const sources = ref([]);
  const portals = ref([]);
  const inboxId = ref(null);
  // The address as the person typed it, or the one we already know.
  const website = ref('');
  // The name customers see, for the chat picture and the last screen.
  const agentName = ref('');
  // The private chat on the Try step, kept so going back doesn't lose it.
  const turns = ref([]);
  // What the site is built with, and whether the chat has been seen on it.
  const builder = ref(SITE_BUILDERS[0]);
  const isSeen = ref(false);
  // True when the person has changes of their own to publish once setup is over.
  const hasOtherChanges = ref(false);

  const webInboxes = computed(() =>
    inboxes.value.filter(item => item.channel_type === 'Channel::WebWidget')
  );
  const inbox = computed(
    () => webInboxes.value.find(item => item.id === inboxId.value) ?? null
  );
  const mode = computed(
    () =>
      agent.value.inboxes?.find(item => item.inbox_id === inboxId.value)
        ?.mode ?? 'off'
  );

  const isReading = computed(() =>
    sources.value.some(source => source.status === 'reading')
  );
  const pages = computed(() =>
    sources.value.reduce((total, source) => total + (source.pages || 0), 0)
  );
  const hasContent = computed(
    () =>
      sources.value.some(source => source.status !== 'failed') ||
      portals.value.some(portal => portal.use_for_magpie)
  );

  let timer = null;
  let isGone = false;
  const refreshSources = async () => {
    clearTimeout(timer);
    const { data } = await aiAgentAPI.sources();
    sources.value = data.sources;
    portals.value = data.portals ?? [];
    if (!isGone && isReading.value) {
      timer = setTimeout(
        () => refreshSources().catch(() => {}),
        SOURCES_POLL_MS
      );
    }
  };
  onBeforeUnmount(() => {
    isGone = true;
    clearTimeout(timer);
  });

  const refreshAgent = async () => {
    const { data } = await aiAgentAPI.show();
    agent.value = data;
    isAvailable.value = data.available !== false;
  };

  const loadExtras = async () => {
    const [basics, setup] = await Promise.allSettled([
      aiAgentAPI.trainSection('basics'),
      aiAgentAPI.setup(),
    ]);
    if (basics.status === 'fulfilled') {
      agentName.value = basics.value.data.draft.value.name;
    }
    if (setup.status === 'fulfilled') {
      isSeen.value = (setup.value.data.widget_seen ?? []).includes(
        inboxId.value
      );
    }
  };

  // A website's address is its name.
  const websiteSource = host =>
    sources.value.find(
      source => source.kind === 'website' && hostOf(source.name) === host
    );

  const load = async () => {
    // A new account has no content list yet, and the wizard works without it.
    await Promise.all([
      refreshAgent(),
      refreshSources().catch(() => {}),
      store.dispatch('inboxes/get'),
    ]);
    const saved = readSetupProgress(accountId);
    const known = webInboxes.value.find(item => item.id === saved.inboxId);
    const chosen = known ?? webInboxes.value[0];
    inboxId.value = chosen?.id ?? null;
    website.value =
      chosen?.website_url ||
      getAccount.value(accountId)?.custom_attributes?.website ||
      '';
    // Both only fill in pictures, and a new account has neither yet.
    if (agent.value.connected) await loadExtras();
  };

  const canOpen = step => {
    if (step === 'website') return true;
    if (step === DONE_STEP) return Boolean(inbox.value) && mode.value !== 'off';
    return WIZARD_STEPS.includes(step) && Boolean(inbox.value);
  };

  // Where to open: the saved place, or past the website when sign-up already added it.
  const firstStep = () => {
    const { step, inboxId: savedInboxId } = readSetupProgress(accountId);
    if (step && savedInboxId === inboxId.value && canOpen(step)) return step;
    return inbox.value && websiteSource(hostOf(inbox.value.website_url))
      ? 'learn'
      : 'website';
  };

  const createInbox = async url => {
    const created = await store.dispatch('inboxes/createWebsiteChannel', {
      name: hostOf(url),
      greeting_enabled: false,
      greeting_message: '',
      channel: {
        type: 'web_widget',
        website_url: url,
        widget_color: WIDGET_COLOR,
        welcome_title: '',
        welcome_tagline: '',
      },
    });
    // Administrators see every inbox, so setup goes on even when this fails.
    await InboxMembersAPI.update({
      inboxId: created.id,
      agentList: [userId.value],
    }).catch(() => {});
    return created;
  };

  const addWebsite = async typed => {
    const url = toWebsiteUrl(typed);
    if (!url) return { isSaved: false, error: '', isBadAddress: true };
    website.value = typed.trim();
    const host = hostOf(url);
    let hasInbox = false;
    try {
      const existing = webInboxes.value.find(
        item => hostOf(item.website_url) === host
      );
      inboxId.value = (existing ?? (await createInbox(url))).id;
      // Sign-up may have connected Magpie since this page opened.
      await refreshAgent();
      if (!agent.value.connected) {
        // Saving the inbox as off connects the account and keeps Magpie quiet until the last step.
        await aiAgentAPI.updateInbox(inboxId.value, { mode: 'off' });
        await refreshAgent();
      }
      hasInbox = true;
      await refreshSources();
      const known = websiteSource(host);
      if (!known || known.status === 'failed') {
        if (known) await aiAgentAPI.readSource(known.id);
        else await aiAgentAPI.addWebsite(url);
        await refreshSources();
      }
      return { isSaved: true };
    } catch (error) {
      return { isSaved: false, error: messageOf(error), canGoOn: hasInbox };
    }
  };

  // Pressing Continue twice joins the save under way, so a site never gets two inboxes.
  let saving = null;
  const saveWebsite = typed => {
    saving ??= addWebsite(typed).finally(() => {
      saving = null;
    });
    return saving;
  };

  // Publishing sends every unpublished section live, so anything besides the wizard's own name and tone is left
  // for the person to publish.
  const turnOn = async chosenMode => {
    const { data } = await aiAgentAPI.train();
    const isOnlyOurs = data.unpublished.every(section => section === 'basics');
    if (data.unpublished.length && isOnlyOurs) await aiAgentAPI.publishTrain();
    await aiAgentAPI.updateInbox(inboxId.value, { mode: chosenMode });
    await refreshAgent();
    return { isPublished: isOnlyOurs };
  };

  return {
    isAvailable,
    agent,
    inbox,
    mode,
    website,
    agentName,
    turns,
    builder,
    isSeen,
    hasOtherChanges,
    sources,
    pages,
    isReading,
    hasContent,
    load,
    canOpen,
    firstStep,
    refreshSources,
    saveWebsite,
    turnOn,
  };
}
