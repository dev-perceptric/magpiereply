import { ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import MemorySwitch from '../components/MemorySwitch.vue';

withFullI18n();

const updateAccount = vi.fn();
const currentAccount = ref({ settings: {} });
vi.mock('dashboard/composables/useAccount', () => ({
  useAccount: () => ({ currentAccount, updateAccount }),
}));
vi.mock('dashboard/composables', () => ({ useAlert: vi.fn() }));
vi.mock('dashboard/api/aiAgent', () => ({
  default: { memories: vi.fn(), clearMemories: vi.fn() },
}));

const Dialog = {
  name: 'Dialog',
  props: ['title', 'description', 'confirmButtonLabel', 'isLoading'],
  emits: ['confirm'],
  setup: (_, { expose }) => {
    const isOpen = ref(false);
    expose({
      open: () => {
        isOpen.value = true;
      },
      close: () => {
        isOpen.value = false;
      },
    });
    return { isOpen };
  },
  template:
    '<div v-if="isOpen" role="dialog">{{ title }} {{ description }}<button @click="$emit(\'confirm\')">ok</button></div>',
};

const mountSwitch = async (count = 0, on = false) => {
  currentAccount.value = { settings: { magpie_remembers_customers: on } };
  aiAgentAPI.memories.mockResolvedValue({ data: { count } });
  const wrapper = mount(MemorySwitch, { global: { stubs: { Dialog } } });
  await flushPromises();
  return wrapper;
};

describe('MemorySwitch', () => {
  beforeEach(() => vi.clearAllMocks());

  it('reminds the admin about the privacy policy before turning on', async () => {
    const wrapper = await mountSwitch();
    await wrapper.find('[data-test="memory-switch"]').trigger('click');
    expect(updateAccount).not.toHaveBeenCalled();
    const dialog = wrapper.find('[role="dialog"]');
    expect(dialog.text()).toContain('privacy policy');
    await dialog.find('button').trigger('click');
    expect(updateAccount).toHaveBeenCalledWith({
      magpie_remembers_customers: true,
    });
  });

  it('turns off at once and keeps the button that deletes what was saved', async () => {
    const wrapper = await mountSwitch(3, true);
    await wrapper.find('[data-test="memory-switch"]').trigger('click');
    expect(updateAccount).toHaveBeenCalledWith({
      magpie_remembers_customers: false,
    });
    const clear = wrapper.find('[data-test="memory-clear"]');
    expect(clear.text()).toBe('Delete 3 memories');
    await clear.trigger('click');
    await wrapper.find('[role="dialog"] button').trigger('click');
    await flushPromises();
    expect(aiAgentAPI.clearMemories).toHaveBeenCalled();
    expect(wrapper.find('[data-test="memory-clear"]').exists()).toBe(false);
  });
});
