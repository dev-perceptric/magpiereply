import { isChannelAvailable } from '../channelAvailability';

describe('isChannelAvailable', () => {
  afterEach(() => {
    window.chatwootConfig = {};
  });

  it('waits for the account to load', () => {
    expect(isChannelAvailable('api', {})).toBe(false);
  });

  it('follows the account features', () => {
    expect(isChannelAvailable('email', { channel_email: true })).toBe(true);
    expect(isChannelAvailable('email', { channel_website: true })).toBe(false);
    expect(isChannelAvailable('telegram', { channel_email: true })).toBe(true);
  });

  it('needs the server app for Facebook', () => {
    const features = { channel_facebook: true };
    window.chatwootConfig = {};
    expect(isChannelAvailable('facebook', features)).toBe(false);
    window.chatwootConfig = { fbAppId: '1' };
    expect(isChannelAvailable('facebook', features)).toBe(true);
  });

  it('says no to a channel it does not know', () => {
    expect(isChannelAvailable('fax', { channel_email: true })).toBe(false);
  });
});
