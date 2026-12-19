import { INBOX_TYPES } from 'dashboard/helper/inbox';

export const CHANNEL_GROUPS = ['chat', 'email', 'whatsapp', 'social', 'sms'];

export const GROUP_ICONS = {
  chat: 'i-lucide-message-circle',
  email: 'i-lucide-mail',
  whatsapp: 'i-lucide-phone',
  social: 'i-lucide-users',
  sms: 'i-lucide-message-square',
};

const GROUP_OF_TYPE = {
  [INBOX_TYPES.WEB]: 'chat',
  [INBOX_TYPES.API]: 'chat',
  [INBOX_TYPES.EMAIL]: 'email',
  [INBOX_TYPES.WHATSAPP]: 'whatsapp',
  [INBOX_TYPES.FB]: 'social',
  [INBOX_TYPES.INSTAGRAM]: 'social',
  [INBOX_TYPES.TIKTOK]: 'social',
  [INBOX_TYPES.TWITTER]: 'social',
  [INBOX_TYPES.TELEGRAM]: 'social',
  [INBOX_TYPES.LINE]: 'social',
  [INBOX_TYPES.SMS]: 'sms',
};

// Twilio carries both SMS and WhatsApp, told apart by the inbox's medium.
export const groupOf = inbox => {
  const channelType = inbox.channel_type || inbox.channelType;
  if (channelType === INBOX_TYPES.TWILIO) {
    return inbox.medium === 'whatsapp' ? 'whatsapp' : 'sms';
  }
  return GROUP_OF_TYPE[channelType];
};

export const groupsFor = inboxes =>
  CHANNEL_GROUPS.map(key => ({
    key,
    inboxes: inboxes.filter(inbox => groupOf(inbox) === key),
  })).filter(group => group.inboxes.length > 0);

const BRAND_LOGOS = {
  [INBOX_TYPES.WHATSAPP]: 'i-logos-whatsapp-icon',
  [INBOX_TYPES.FB]: 'i-logos-messenger',
  [INBOX_TYPES.INSTAGRAM]: 'i-logos-instagram-icon',
  [INBOX_TYPES.TIKTOK]: 'i-logos-tiktok-icon',
  [INBOX_TYPES.TWITTER]: 'i-logos-x',
  [INBOX_TYPES.TELEGRAM]: 'i-logos-telegram',
};

const EMAIL_PROVIDER_LOGOS = {
  google: 'i-logos-google-gmail',
  microsoft: 'i-logos-microsoft-icon',
};

// The brand logo for an inbox; channels with no logo in the set (website, API,
// LINE, plain email and SMS) fall back to their group's Lucide icon.
export const channelLogo = inbox => {
  const channelType = inbox.channel_type || inbox.channelType;
  if (channelType === INBOX_TYPES.TWILIO) {
    return inbox.medium === 'whatsapp'
      ? BRAND_LOGOS[INBOX_TYPES.WHATSAPP]
      : 'i-logos-twilio-icon';
  }
  if (
    channelType === INBOX_TYPES.EMAIL &&
    EMAIL_PROVIDER_LOGOS[inbox.provider]
  ) {
    return EMAIL_PROVIDER_LOGOS[inbox.provider];
  }
  return BRAND_LOGOS[channelType] || GROUP_ICONS[groupOf(inbox)];
};
