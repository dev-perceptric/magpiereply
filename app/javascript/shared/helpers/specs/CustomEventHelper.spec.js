import { dispatchWindowEvent } from '../CustomEventHelper';

describe('dispatchWindowEvent', () => {
  const heard = eventName => {
    const listener = vi.fn();
    window.addEventListener(eventName, listener, { once: true });
    return listener;
  };

  it('tells the page under the older name and the MagpieReply name', () => {
    const older = heard('chatwoot:on-message');
    const current = heard('magpiereply:on-message');
    dispatchWindowEvent({ eventName: 'chatwoot:on-message', data: { id: 1 } });
    expect(older.mock.lastCall[0].detail).toEqual({ id: 1 });
    expect(current.mock.lastCall[0].detail).toEqual({ id: 1 });
  });

  it('sends any other event once', () => {
    const listener = vi.fn();
    window.addEventListener('something', listener);
    dispatchWindowEvent({ eventName: 'something' });
    window.removeEventListener('something', listener);
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
