import { flushPromises, mount } from '@vue/test-utils';
import HL from '../figures/hairline';
import { FIGURES } from '../figures/figures';
import HairlineFigure from '../components/HairlineFigure.vue';

const stop = vi.fn();
const destroy = vi.fn();

// jsdom has no layout or IntersectionObserver, so the engine itself is left out.
vi.mock('../figures/hairline', () => ({
  default: { inject: vi.fn(), mk: vi.fn(), tour: vi.fn() },
}));
vi.mock('../figures/figures', () => ({
  FIGURES: {
    gate: { value: 0.5, tour: [[200, 150]], mount: vi.fn() },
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

describe('HairlineFigure', () => {
  it('draws the figure, hidden from screen readers, and lets it move', async () => {
    const wrapper = await draw();
    expect(wrapper.attributes('aria-hidden')).toBe('true');
    expect(FIGURES.gate.mount).toHaveBeenCalledOnce();
    expect(HL.tour).toHaveBeenLastCalledWith(wrapper.element, [[200, 150]]);
  });

  it('stays at one spot when asked, and moves again after', async () => {
    const wrapper = await draw({ hold: [300, 190] });
    expect(HL.tour).toHaveBeenLastCalledWith(wrapper.element, [[300, 190]]);
    await wrapper.setProps({ hold: null });
    expect(stop).toHaveBeenCalledOnce();
    expect(HL.tour).toHaveBeenLastCalledWith(wrapper.element, [[200, 150]]);
  });

  it('stops when it leaves the page', async () => {
    const wrapper = await draw();
    wrapper.unmount();
    expect(stop).toHaveBeenCalledOnce();
    expect(destroy).toHaveBeenCalledOnce();
  });
});
