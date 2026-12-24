import Cookies from 'js-cookie';
import { IFrameHelper } from '../sdk/IFrameHelper';
import './sdk';

vi.mock('../sdk/IFrameHelper', () => ({
  IFrameHelper: {
    createFrame: vi.fn(),
    sendMessage: vi.fn(),
  },
}));

describe('$chatwoot.setUser', () => {
  beforeEach(() => {
    delete window.$chatwoot;
    window.chatwootSettings = {};
    vi.spyOn(Cookies, 'get').mockReturnValue(undefined);
    vi.spyOn(Cookies, 'set').mockImplementation(() => {});

    window.chatwootSDK.run({
      baseUrl: 'https://app.chatwoot.com',
      websiteToken: 'website-token',
    });
  });

  afterEach(() => {
    delete window.$chatwoot;
    delete window.chatwootSettings;
    vi.restoreAllMocks();
  });

  it('updates the SDK identity synchronously', () => {
    const user = { name: 'Pranav' };

    const result = window.$chatwoot.setUser('first-user', user);

    expect(result).toBeUndefined();
    expect(window.$chatwoot.identifier).toBe('first-user');
    expect(window.$chatwoot.user).toBe(user);
    expect(IFrameHelper.sendMessage).toHaveBeenCalledWith('set-user', {
      identifier: 'first-user',
      user,
    });
  });

  it('keeps the latest identity after consecutive calls', () => {
    const firstUser = { name: 'First user' };
    const secondUser = { name: 'Second user' };

    window.$chatwoot.setUser('first-user', firstUser);
    window.$chatwoot.setUser('second-user', secondUser);

    expect(window.$chatwoot.identifier).toBe('second-user');
    expect(window.$chatwoot.user).toBe(secondUser);
    expect(IFrameHelper.sendMessage).toHaveBeenLastCalledWith('set-user', {
      identifier: 'second-user',
      user: secondUser,
    });
  });
});

describe('MagpieReply names', () => {
  const start = () =>
    window.magpieReplySDK.run({
      baseUrl: 'https://app.test',
      websiteToken: 't',
    });

  beforeEach(() => {
    delete window.$chatwoot;
    delete window.$magpieReply;
  });

  afterEach(() => {
    ['$chatwoot', '$magpieReply', 'chatwootSettings'].forEach(name => {
      delete window[name];
    });
    delete window.magpieReplySettings;
  });

  it('starts the chat and exposes the same controls under both names', () => {
    start();
    expect(window.$magpieReply.websiteToken).toBe('t');
    expect(window.$magpieReply).toBe(window.$chatwoot);
  });

  it('reads magpieReplySettings', () => {
    window.magpieReplySettings = { position: 'left', launcherTitle: 'Hello' };
    start();
    expect(window.$magpieReply.position).toBe('left');
    expect(window.$magpieReply.launcherTitle).toBe('Hello');
  });

  it('still reads chatwootSettings, for sites with the older code', () => {
    window.chatwootSettings = { position: 'left', launcherTitle: 'Old' };
    window.magpieReplySettings = { launcherTitle: 'New' };
    start();
    expect(window.$magpieReply.position).toBe('left');
    expect(window.$magpieReply.launcherTitle).toBe('New');
  });
});
