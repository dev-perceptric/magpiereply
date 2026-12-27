import { flushPromises, mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import { useAlert } from 'dashboard/composables';
import MagpieMemoriesAPI from 'dashboard/api/magpieMemories';
import MagpieMemories from '../MagpieMemories.vue';

withFullI18n();

vi.mock('dashboard/composables', () => ({ useAlert: vi.fn() }));
vi.mock('dashboard/api/magpieMemories', () => ({
  default: { list: vi.fn(), save: vi.fn(), remove: vi.fn() },
}));

const SAVED = [
  { id: 1, content: 'Uses the Starter plan' },
  { id: 2, content: 'Prefers email' },
];
const mountList = async (memories = SAVED) => {
  MagpieMemoriesAPI.list.mockResolvedValue({
    data: { memories: memories.map(memory => ({ ...memory })) },
  });
  const wrapper = mount(MagpieMemories, {
    props: { contactId: 9 },
    attachTo: document.body,
  });
  await flushPromises();
  return wrapper;
};
const lines = wrapper =>
  wrapper.findAll('[data-test="memory"]').map(row => row.text());

describe('MagpieMemories', () => {
  beforeEach(() => vi.clearAllMocks());

  it('corrects one', async () => {
    const wrapper = await mountList();
    await wrapper.find('button[aria-label="Edit"]').trigger('click');
    await wrapper.find('input').setValue(' Uses the Pro plan ');
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(MagpieMemoriesAPI.save).toHaveBeenCalledWith(
      9,
      1,
      'Uses the Pro plan'
    );
    expect(lines(wrapper)).toEqual(['Uses the Pro plan', 'Prefers email']);
  });

  it('deletes one, and keeps it when that fails', async () => {
    const wrapper = await mountList();
    MagpieMemoriesAPI.remove.mockRejectedValueOnce(new Error('offline'));
    await wrapper.find('button[aria-label="Delete"]').trigger('click');
    await flushPromises();
    expect(useAlert).toHaveBeenCalled();
    expect(lines(wrapper)).toHaveLength(2);
    await wrapper.find('button[aria-label="Delete"]').trigger('click');
    await flushPromises();
    expect(lines(wrapper)).toEqual(['Prefers email']);
  });

  it("shows only the open chat's customer", async () => {
    const wrapper = await mountList();
    let answerFirst;
    MagpieMemoriesAPI.list
      .mockReturnValueOnce(
        new Promise(resolve => {
          answerFirst = resolve;
        })
      )
      .mockResolvedValueOnce({ data: { memories: [] } });
    await wrapper.setProps({ contactId: 10 });
    await wrapper.setProps({ contactId: 11 });
    answerFirst({ data: { memories: SAVED } });
    await flushPromises();
    expect(wrapper.text()).toBe('Nothing yet');
  });
});
