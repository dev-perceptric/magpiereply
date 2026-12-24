// Channels that also need this server's own app at Meta or TikTok.
const APP_IDS = {
  facebook: 'fbAppId',
  instagram: 'instagramAppId',
  tiktok: 'tiktokAppId',
};
const FEATURES = {
  website: 'channel_website',
  email: 'channel_email',
  facebook: 'channel_facebook',
  instagram: 'channel_instagram',
  tiktok: 'channel_tiktok',
  voice: 'channel_voice',
  whatsapp_call: 'channel_voice',
};
const ALWAYS_ON = ['api', 'whatsapp', 'sms', 'telegram', 'line', 'twilio'];

// Whether an account can connect a kind of channel right now. `features` is empty until the account has loaded.
export const isChannelAvailable = (key, features = {}) => {
  if (!Object.keys(features).length) return false;
  if (ALWAYS_ON.includes(key)) return true;
  if (!features[FEATURES[key]]) return false;
  return !APP_IDS[key] || Boolean(window.chatwootConfig?.[APP_IDS[key]]);
};
