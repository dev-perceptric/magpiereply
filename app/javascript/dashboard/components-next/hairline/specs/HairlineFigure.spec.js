import { flushPromises, mount } from '@vue/test-utils';
import HL from '../figures/hairline';
import { FIGURES } from '../figures';
import HairlineFigure from '../HairlineFigure.vue';

const stop = vi.fn();
const destroy = vi.fn();

// jsdom has no layout or IntersectionObserver, so the engine itself is left out.
vi.mock('../figures/hairline', () => ({
  default: { inject: vi.fn(), mk: vi.fn(), tour: vi.fn() },
}));
vi.mock('../figures', () => ({
  FIGURES: {
    gate: { value: 0.5, tour: [[200, 150], null], mount: vi.fn() },
  },
}));

const draw = async props => {
  HL.tour.mockReturnValue({ stop });
  FIGURES.gate.mount.mockReturnValue({ destroy });
  const wrapper = mount(HairlineFigure, { props: { name: 'gate', ...props } });
  await vi.dynamicImportSettled();
  await flushPromises();
  return wrapper;
};
const lastTour = () => HL.tour.mock.lastCall;

describe('HairlineFigure', () => {
  it('draws the figure, hidden from screen readers, and lets it move', async () => {
    const wrapper = await draw();
    expect(wrapper.attributes('aria-hidden')).toBe('true');
    expect(FIGURES.gate.mount).toHaveBeenCalledOnce();
    expect(lastTour().slice(0, 2)).toEqual([
      wrapper.element,
      [[200, 150], null],
    ]);
  });

  it('stays at one spot when asked, and moves again after', async () => {
    const wrapper = await draw({ hold: [300, 190] });
    expect(lastTour()[1]).toEqual([[300, 190]]);
    await wrapper.setProps({ hold: null });
    expect(stop).toHaveBeenCalledOnce();
    expect(lastTour()[1]).toEqual([[200, 150], null]);
  });

  it('keeps going round until told to move once', async () => {
    await draw();
    lastTour()[2]?.(1);
    expect(stop).not.toHaveBeenCalled();

    await draw({ once: true });
    lastTour()[2](0);
    expect(stop).not.toHaveBeenCalled();
    lastTour()[2](1);
    expect(stop).toHaveBeenCalledOnce();
  });

  it('takes the green of the AI Agent area only when asked', async () => {
    const blue = await draw();
    const teal = await draw({ tone: 'teal' });
    expect(blue.classes().join(' ')).toContain('--blue-9');
    expect(teal.classes().join(' ')).toContain('--teal-9');
  });

  it('stops when it leaves the page', async () => {
    const wrapper = await draw();
    wrapper.unmount();
    expect(stop).toHaveBeenCalledOnce();
    expect(destroy).toHaveBeenCalledOnce();
  });
});
