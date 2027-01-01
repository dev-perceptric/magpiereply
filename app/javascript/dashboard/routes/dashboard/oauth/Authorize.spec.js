import { flushPromises, mount } from '@vue/test-utils';
import { createStore } from 'vuex';
import { createMemoryHistory, createRouter } from 'vue-router';
import { withFullI18n } from 'test-i18n';
import Authorize from './Authorize.vue';

withFullI18n();

const query = {
  client_id: 'https://claude.ai/oauth/claude-code-client-metadata',
  redirect_uri: 'https://query.example/callback',
  state: 'a&b=c',
};
const details = {
  client: { name: 'Claude Code', host: 'claude.ai' },
  redirect_host: 'localhost',
  scopes: ['magpie:read', 'magpie:suggest', 'magpie:manage'],
  accounts: [
    { id: 1, name: 'Acme' },
    { id: 2, name: 'Globex' },
  ],
};
const answer = {
  data: {
    status: 'redirect',
    redirect_uri: 'http://localhost:33418/callback?code=1',
  },
};
// Doorkeeper sends a no, and any refusal the app should hear about, with status 400.
const denial = {
  response: {
    status: 400,
    data: {
      status: 'redirect',
      redirect_uri: 'http://localhost:33418/callback?error=access_denied',
    },
  },
};
const READ = 'Read how Magpie is set up';
const SUGGEST = 'Suggest changes for you to review';
const MANAGE = 'Add accounts, websites and chat widgets';

const mountPage = async ({ installationName = 'MagpieReply' } = {}) => {
  const store = createStore({
    getters: { 'globalConfig/get': () => ({ installationName }) },
  });
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/app/oauth/authorize', component: Authorize }],
  });
  await router.push({ path: '/app/oauth/authorize', query });
  const wrapper = mount(Authorize, { global: { plugins: [router, store] } });
  await flushPromises();
  return wrapper;
};
const button = (wrapper, label) =>
  wrapper.findAll('button').find(item => item.text() === label);

describe('Authorize', () => {
  let axios;
  let assign;
  const originalLocation = window.location;
  const originalAxios = window.axios;

  beforeEach(() => {
    axios = {
      get: vi.fn().mockResolvedValue({ data: details }),
      post: vi.fn().mockResolvedValue(answer),
      delete: vi.fn().mockRejectedValue(denial),
    };
    window.axios = axios;
    assign = vi.fn();
    delete window.location;
    window.location = { assign };
  });

  afterEach(() => {
    window.axios = originalAxios;
    window.location = originalLocation;
  });

  it('shows who is asking, what they can do and where the person goes next', async () => {
    const wrapper = await mountPage();

    expect(axios.get).toHaveBeenCalledWith('/oauth/authorize/details', {
      params: query,
    });
    const text = wrapper.text();
    expect(text).toContain('Connect Claude Code to MagpieReply?');
    expect(text).toContain('claude.ai');
    expect(text).toContain(
      'Claude Code will work as you in every account you manage, including ones you add later.'
    );
    expect(text).toContain('Acme, Globex');
    expect(wrapper.findAll('li').map(item => item.text())).toEqual([
      READ,
      SUGGEST,
      MANAGE,
    ]);
    expect(text).toContain("It can't publish changes or read customer chats.");
    expect(text).toContain("You'll go back to localhost.");
  });

  it("names the person's own installation and leaves the app's name alone", async () => {
    axios.get.mockResolvedValue({
      data: {
        ...details,
        client: { name: 'MagpieReply $& Chatwoot {app}', host: 'claude.ai' },
      },
    });
    const wrapper = await mountPage({ installationName: 'Acme Desk' });

    expect(wrapper.find('h1').text()).toBe(
      'Connect MagpieReply $& Chatwoot {app} to Acme Desk?'
    );
  });

  it('lists only what the app asked for', async () => {
    axios.get.mockResolvedValue({
      data: { ...details, scopes: ['magpie:read'] },
    });
    const wrapper = await mountPage();

    expect(wrapper.findAll('li').map(item => item.text())).toEqual([READ]);
  });

  it('never answers by itself', async () => {
    await mountPage();

    expect(axios.post).not.toHaveBeenCalled();
    expect(axios.delete).not.toHaveBeenCalled();
    expect(assign).not.toHaveBeenCalled();
  });

  it('allows, then opens the address the server gave', async () => {
    const wrapper = await mountPage();
    await button(wrapper, 'Allow').trigger('click');

    expect(button(wrapper, 'Allow').element.disabled).toBe(true);
    expect(button(wrapper, 'Cancel').element.disabled).toBe(true);
    await flushPromises();

    expect(axios.post).toHaveBeenCalledWith('/oauth/authorize', query);
    expect(assign).toHaveBeenCalledExactlyOnceWith(answer.data.redirect_uri);
  });

  it('says no, then opens the address the server gave', async () => {
    const wrapper = await mountPage();
    await button(wrapper, 'Cancel').trigger('click');
    await flushPromises();

    expect(axios.delete).toHaveBeenCalledWith('/oauth/authorize', {
      data: query,
    });
    expect(axios.post).not.toHaveBeenCalled();
    expect(assign).toHaveBeenCalledExactlyOnceWith(
      denial.response.data.redirect_uri
    );
    expect(wrapper.find('[role="alert"]').exists()).toBe(false);
  });

  it('shows the error of an invalid request and no Allow button', async () => {
    axios.get.mockRejectedValue({
      response: {
        data: {
          error: 'invalid_redirect_uri',
          error_description: "The return address isn't registered.",
        },
      },
    });
    const wrapper = await mountPage();

    const alert = wrapper.find('[role="alert"]').text();
    expect(alert).toContain("This app can't connect.");
    expect(alert).toContain("The return address isn't registered.");
    expect(wrapper.findAll('button')).toHaveLength(0);
    expect(assign).not.toHaveBeenCalled();
  });

  it('stays on the page and can be tried again when the answer fails', async () => {
    axios.post.mockRejectedValueOnce(new Error('Network Error'));
    const wrapper = await mountPage();
    await button(wrapper, 'Allow').trigger('click');
    await flushPromises();

    expect(assign).not.toHaveBeenCalled();
    expect(wrapper.find('[role="alert"]').exists()).toBe(true);

    await button(wrapper, 'Allow').trigger('click');
    await flushPromises();
    expect(assign).toHaveBeenCalledExactlyOnceWith(answer.data.redirect_uri);
  });
});
