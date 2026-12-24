import { channelStatus } from '../helpers/channelStatus';

const EMAIL = { id: 1, channel_type: 'Channel::Email' };
const SITE = { id: 2, channel_type: 'Channel::WebWidget' };

describe('channelStatus', () => {
  it('says an email inbox with no way to receive mail is unfinished', () => {
    expect(channelStatus(EMAIL)).toBe('unfinished');
  });

  it('says when email arrives but replies have no way out', () => {
    expect(channelStatus({ ...EMAIL, imap_enabled: true })).toBe('no_sending');
  });

  it('is happy with a mailbox that receives and sends', () => {
    const inbox = { ...EMAIL, imap_enabled: true, smtp_enabled: true };
    expect(channelStatus(inbox)).toBe('ready');
  });

  it('is happy with forwarded mail', () => {
    expect(channelStatus({ ...EMAIL, forwarding_enabled: true })).toBe('ready');
  });

  it('ignores the sign-in flag on a Gmail inbox that uses an app password', () => {
    const inbox = {
      ...EMAIL,
      imap_enabled: true,
      smtp_enabled: true,
      reauthorization_required: true,
    };
    expect(channelStatus(inbox)).toBe('ready');
  });

  it('asks for a new sign-in when one ran out', () => {
    const google = { ...EMAIL, provider: 'google' };
    expect(channelStatus(google)).toBe('ready');
    expect(channelStatus({ ...google, reauthorization_required: true })).toBe(
      'sign_in'
    );
    const page = { id: 3, channel_type: 'Channel::FacebookPage' };
    expect(channelStatus({ ...page, reauthorization_required: true })).toBe(
      'sign_in'
    );
  });

  it('says when no visitor has loaded the website chat', () => {
    expect(channelStatus(SITE, [])).toBe('not_seen');
    expect(channelStatus(SITE, [2])).toBe('ready');
  });

  it('makes no claim about the website when we could not look', () => {
    expect(channelStatus(SITE, null)).toBe('ready');
  });
});
