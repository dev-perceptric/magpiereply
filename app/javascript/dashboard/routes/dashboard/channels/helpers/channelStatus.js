import { INBOX_TYPES } from 'dashboard/helper/inbox';

const emailStatus = inbox => {
  // These sign in with Google or Microsoft, so there are no mailbox details to check.
  if (inbox.provider)
    return inbox.reauthorization_required ? 'sign_in' : 'ready';
  if (!inbox.imap_enabled) {
    return inbox.forwarding_enabled ? 'ready' : 'unfinished';
  }
  return inbox.smtp_enabled ? 'ready' : 'no_sending';
};

// Whether messages can come in and go out of an inbox. `seenInboxIds` lists the website chats a visitor has loaded,
// or is null when we couldn't look.
export const channelStatus = (inbox, seenInboxIds = null) => {
  if (inbox.channel_type === INBOX_TYPES.EMAIL) return emailStatus(inbox);
  if (inbox.reauthorization_required) return 'sign_in';
  const isUnseen =
    inbox.channel_type === INBOX_TYPES.WEB &&
    seenInboxIds &&
    !seenInboxIds.includes(inbox.id);
  return isUnseen ? 'not_seen' : 'ready';
};
