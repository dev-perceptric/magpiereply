import { INBOX_TYPES } from 'dashboard/helper/inbox';
import {
  CHANNEL_GROUPS,
  GROUP_ICONS,
  channelLogo,
  groupOf,
  groupsFor,
} from '../constants/channelGroups';

const inbox = (channelType, extra = {}) => ({
  id: 1,
  channel_type: channelType,
  ...extra,
});

describe('groupOf', () => {
  it.each([
    [INBOX_TYPES.WEB, {}, 'chat'],
    [INBOX_TYPES.API, {}, 'chat'],
    [INBOX_TYPES.EMAIL, {}, 'email'],
    [INBOX_TYPES.WHATSAPP, {}, 'whatsapp'],
    [INBOX_TYPES.TWILIO, { medium: 'whatsapp' }, 'whatsapp'],
    [INBOX_TYPES.FB, {}, 'social'],
    [INBOX_TYPES.INSTAGRAM, {}, 'social'],
    [INBOX_TYPES.TIKTOK, {}, 'social'],
    [INBOX_TYPES.TWITTER, {}, 'social'],
    [INBOX_TYPES.TELEGRAM, {}, 'social'],
    [INBOX_TYPES.LINE, {}, 'social'],
    [INBOX_TYPES.SMS, {}, 'sms'],
    [INBOX_TYPES.TWILIO, { medium: 'sms' }, 'sms'],
    [INBOX_TYPES.TWILIO, {}, 'sms'],
  ])('puts %s %j in %s', (type, extra, group) => {
    expect(groupOf(inbox(type, extra))).toBe(group);
  });

  it('reads the camelCased channelType too', () => {
    expect(groupOf({ channelType: INBOX_TYPES.EMAIL })).toBe('email');
  });

  it('returns undefined for a channel Magpie does not cover', () => {
    expect(groupOf(inbox('Channel::Voice'))).toBeUndefined();
  });
});

describe('groupsFor', () => {
  it('keeps the CHANNEL_GROUPS order and drops empty groups', () => {
    const groups = groupsFor([
      inbox(INBOX_TYPES.SMS, { id: 1 }),
      inbox(INBOX_TYPES.EMAIL, { id: 2 }),
      inbox(INBOX_TYPES.WEB, { id: 3 }),
      inbox(INBOX_TYPES.API, { id: 4 }),
    ]);
    expect(groups.map(group => group.key)).toEqual(['chat', 'email', 'sms']);
    expect(groups[0].inboxes.map(item => item.id)).toEqual([3, 4]);
  });

  it('returns nothing for no inboxes', () => {
    expect(groupsFor([])).toEqual([]);
  });

  it('has an icon for every group', () => {
    CHANNEL_GROUPS.forEach(key =>
      expect(GROUP_ICONS[key]).toMatch(/^i-lucide-/)
    );
  });
});

describe('channelLogo', () => {
  it.each([
    [INBOX_TYPES.WHATSAPP, {}, 'i-logos-whatsapp-icon'],
    [INBOX_TYPES.TWILIO, { medium: 'whatsapp' }, 'i-logos-whatsapp-icon'],
    [INBOX_TYPES.FB, {}, 'i-logos-messenger'],
    [INBOX_TYPES.INSTAGRAM, {}, 'i-logos-instagram-icon'],
    [INBOX_TYPES.TIKTOK, {}, 'i-logos-tiktok-icon'],
    [INBOX_TYPES.TWITTER, {}, 'i-logos-x'],
    [INBOX_TYPES.TELEGRAM, {}, 'i-logos-telegram'],
    [INBOX_TYPES.TWILIO, { medium: 'sms' }, 'i-logos-twilio-icon'],
    [INBOX_TYPES.EMAIL, { provider: 'google' }, 'i-logos-google-gmail'],
    [INBOX_TYPES.EMAIL, { provider: 'microsoft' }, 'i-logos-microsoft-icon'],
  ])('%s %j has the brand logo %s', (channelType, extra, logo) => {
    expect(channelLogo(inbox(channelType, extra))).toBe(logo);
  });

  it.each([
    [INBOX_TYPES.WEB, {}, GROUP_ICONS.chat],
    [INBOX_TYPES.API, {}, GROUP_ICONS.chat],
    [INBOX_TYPES.EMAIL, {}, GROUP_ICONS.email],
    [INBOX_TYPES.LINE, {}, GROUP_ICONS.social],
    [INBOX_TYPES.SMS, {}, GROUP_ICONS.sms],
  ])('%s %j has no brand logo and uses its group icon', (type, extra, icon) => {
    expect(channelLogo(inbox(type, extra))).toBe(icon);
  });
});
