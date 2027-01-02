import { mount } from '@vue/test-utils';
import { nextTick } from 'vue';
import { emitter } from 'shared/helpers/mitt';
import { BUS_EVENTS } from 'shared/constants/busEvents';
import NetworkNotification from '../NetworkNotification.vue';

vi.mock('vue-i18n', () => ({ useI18n: () => ({ t: key => key }) }));
vi.mock('vue-router', () => ({ useRoute: () => ({ name: 'home' }) }));

const OFFLINE = 'NETWORK.NOTIFICATION.OFFLINE';
const RECONNECTED = 'NETWORK.NOTIFICATION.RECONNECT_SUCCESS';

describe('NetworkNotification', () => {
  let wrapper;
  let isHidden;

  const setHidden = value => {
    isHidden = value;
    document.dispatchEvent(new Event('visibilitychange'));
  };
  const wait = async ms => {
    vi.advanceTimersByTime(ms);
    await nextTick();
  };
  // What the banner says, or null while it's hidden
  const banner = () => {
    const root = wrapper.find('.fixed');
    return root.element.style.display === 'none' ? null : root.text();
  };

  beforeEach(() => {
    vi.useFakeTimers();
    isHidden = false;
    vi.spyOn(document, 'hidden', 'get').mockImplementation(() => isHidden);
    wrapper = mount(NetworkNotification, {
      global: {
        mocks: { $t: key => key },
        stubs: { Button: true, FluentIcon: true, transition: false },
      },
    });
  });

  afterEach(() => {
    wrapper.unmount();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('says offline once the connection has been gone for 5 seconds', async () => {
    emitter.emit(BUS_EVENTS.WEBSOCKET_DISCONNECT);
    await wait(4900);
    expect(banner()).toBeNull();

    await wait(200);
    expect(banner()).toBe(OFFLINE);
  });

  it('says nothing when the connection comes back before that', async () => {
    emitter.emit(BUS_EVENTS.WEBSOCKET_DISCONNECT);
    await wait(2000);
    emitter.emit(BUS_EVENTS.WEBSOCKET_RECONNECT);
    await wait(0);
    expect(banner()).toBeNull();

    await wait(10000);
    expect(banner()).toBeNull();
  });

  it('gives an unused tab time to reconnect when the person returns', async () => {
    setHidden(true);
    emitter.emit(BUS_EVENTS.WEBSOCKET_DISCONNECT);
    await wait(60000);
    setHidden(false);
    await wait(1000);
    expect(banner()).toBeNull();

    emitter.emit(BUS_EVENTS.WEBSOCKET_RECONNECT);
    await wait(10000);
    expect(banner()).toBeNull();
  });

  it('says offline when the person returns and the connection stays gone', async () => {
    setHidden(true);
    emitter.emit(BUS_EVENTS.WEBSOCKET_DISCONNECT);
    await wait(60000);
    setHidden(false);
    await wait(5100);

    expect(banner()).toBe(OFFLINE);
  });

  it('says it reconnected after it said offline', async () => {
    emitter.emit(BUS_EVENTS.WEBSOCKET_DISCONNECT);
    await wait(5100);
    emitter.emit(BUS_EVENTS.WEBSOCKET_RECONNECT);
    emitter.emit(BUS_EVENTS.WEBSOCKET_RECONNECT_COMPLETED);
    await wait(0);

    expect(banner()).toBe(RECONNECTED);
  });
});
