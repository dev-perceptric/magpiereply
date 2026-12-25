import { flushPromises, mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import voiceAgentsAPI from 'dashboard/api/voiceAgents';
import TestCallPanel from '../components/voice/TestCallPanel.vue';
import { closeMic, openMic, startCall } from '../helpers/liveCall';
import { CALL_RATE, fromBase64, resampler, toBase64 } from '../helpers/pcm';
import { voicePage } from './voiceFixture';

withFullI18n();

vi.mock('dashboard/api/voiceAgents', () => ({
  default: { startTest: vi.fn(), endTest: vi.fn() },
}));
vi.mock('../helpers/liveCall', () => ({
  openMic: vi.fn(),
  closeMic: vi.fn(),
  startCall: vi.fn(),
}));

const TEST = { url: 'wss://x', token: 'once', call_id: 'ac_1', max_seconds: 3 };

let on;
const stop = vi.fn();
const start = async () => {
  const { page, mountOptions } = voicePage();
  const wrapper = mount(TestCallPanel, mountOptions);
  await wrapper.findAll('button').at(-1).trigger('click');
  await flushPromises();
  return { wrapper, page };
};

describe('TestCallPanel', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.resetAllMocks();
    openMic.mockResolvedValue({});
    voiceAgentsAPI.startTest.mockResolvedValue({ data: TEST });
    voiceAgentsAPI.endTest.mockResolvedValue({
      data: { test_minutes_left: 19 },
    });
    startCall.mockImplementation((at, io, hooks) => {
      on = hooks;
      return { stop: stop.mockImplementation(() => hooks.onEnd('')) };
    });
  });
  afterEach(() => vi.useRealTimers());

  it('saves the draft, shows the call and reports its length', async () => {
    const { wrapper, page } = await start();
    expect(page.save).toHaveBeenCalled();
    on.onReady();
    on.onTurn({ id: 1, who: 'agent', text: 'Hel', done: false });
    on.onTurn({ id: 1, who: 'agent', text: 'Hello.', done: true });
    await vi.advanceTimersByTimeAsync(2000);
    expect(wrapper.text()).toContain('00:02');
    expect(wrapper.text()).toContain('Hello.');
    on.onEnd('');
    await flushPromises();
    expect(voiceAgentsAPI.endTest).toHaveBeenCalledWith(3, 'ac_1', 2);
    expect(wrapper.text()).toContain('19 test minutes left');
  });

  it('ends at the time limit, and when the panel closes', async () => {
    await start();
    on.onReady();
    await vi.advanceTimersByTimeAsync(3000);
    expect(stop).toHaveBeenCalledTimes(1);

    const { wrapper } = await start();
    wrapper.unmount();
    expect(stop).toHaveBeenCalledTimes(2);
  });

  it('starts no call without a microphone', async () => {
    openMic.mockRejectedValue(new Error('MIC_BLOCKED'));
    const { wrapper } = await start();
    expect(voiceAgentsAPI.startTest).not.toHaveBeenCalled();
    expect(wrapper.find('[role="alert"]').text()).toContain(
      'blocked the microphone'
    );
  });

  it("starts no call on a draft that didn't save", async () => {
    const { page, mountOptions } = voicePage();
    page.save.mockResolvedValue(false);
    const wrapper = mount(TestCallPanel, mountOptions);
    await wrapper.findAll('button').at(-1).trigger('click');
    await flushPromises();
    expect(voiceAgentsAPI.startTest).not.toHaveBeenCalled();
    expect(closeMic).toHaveBeenCalled();
  });
});

describe('call sound', () => {
  it('survives the trip through base64', () => {
    const samples = fromBase64(toBase64(Float32Array.from([0, 0.5, -1])));
    expect(samples[1]).toBeCloseTo(0.5, 3);
    expect(samples[2]).toBeCloseTo(-1, 3);
  });

  it('changes the rate the same in pieces as in one go', () => {
    const wave = Float32Array.from({ length: 4800 }, (_, i) =>
      Math.sin(i / 20)
    );
    const whole = resampler(48_000, CALL_RATE)(wave);
    const fit = resampler(48_000, CALL_RATE);
    const pieces = [0, 1, 2, 3].flatMap(i => [
      ...fit(wave.slice(i * 1200, (i + 1) * 1200)),
    ]);
    expect(pieces).toHaveLength(whole.length);
    expect(pieces[1500]).toBeCloseTo(whole[1500], 5);
  });
});
