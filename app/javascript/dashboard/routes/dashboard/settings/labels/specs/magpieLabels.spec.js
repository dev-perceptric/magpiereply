import { shallowMount, flushPromises } from '@vue/test-utils';
import { reactive, ref } from 'vue';
import { createStore } from 'vuex';
import AddLabel from '../AddLabel.vue';
import EditLabel from '../EditLabel.vue';
import PrioritySwitch from '../PrioritySwitch.vue';
import Switch from 'dashboard/components-next/switch/Switch.vue';

const state = vi.hoisted(() => ({ on: true, account: null, update: null }));

vi.mock('dashboard/composables', () => ({ useAlert: vi.fn() }));
vi.mock('dashboard/composables/useCaptain', () => ({
  useCaptain: () => ({ captainTasksEnabled: ref(state.on) }),
}));
vi.mock('dashboard/composables/useAccount', () => ({
  useAccount: () => ({
    currentAccount: ref(state.account),
    updateAccount: state.update,
  }),
}));
vi.mock('vue-i18n', async importOriginal => ({
  ...(await importOriginal()),
  useI18n: () => ({ t: key => key }),
}));

const create = vi.fn();
const update = vi.fn();
const mountForm = (component, props = {}) =>
  shallowMount(component, {
    props,
    global: {
      plugins: [
        createStore({
          modules: {
            labels: {
              namespaced: true,
              getters: { getUIFlags: () => ({}) },
              actions: {
                create: (_, label) => create(label),
                update: (_, label) => update(label),
              },
            },
          },
        }),
      ],
      mocks: { $t: key => key },
      stubs: {
        'woot-modal-header': true,
        'woot-input': true,
        'woot-color-picker': true,
      },
    },
  });
const CHECKBOX = '[data-testid="label-magpie-applies"]';

describe('labels Magpie adds by itself', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.on = true;
  });

  it('is off for a new label until someone ticks it', async () => {
    const wrapper = mountForm(AddLabel, { prefillTitle: 'billing' });
    await wrapper.find('form').trigger('submit');
    expect(create.mock.calls[0][0].magpie_applies).toBe(false);

    await wrapper.find(CHECKBOX).setValue(true);
    await wrapper.find('form').trigger('submit');
    expect(create.mock.calls[1][0].magpie_applies).toBe(true);
  });

  it('starts from what the label has and can be turned off', async () => {
    const wrapper = mountForm(EditLabel, {
      selectedResponse: {
        id: 1,
        title: 'billing',
        color: '#000',
        show_on_sidebar: true,
        magpie_applies: true,
      },
    });
    await flushPromises();
    expect(wrapper.find(CHECKBOX).element.checked).toBe(true);
    await wrapper.find(CHECKBOX).setValue(false);
    await wrapper.find('form').trigger('submit');
    expect(update.mock.calls[0][0]).toMatchObject({
      id: 1,
      magpie_applies: false,
    });
  });

  it('is hidden while Magpie is off', () => {
    state.on = false;
    expect(mountForm(AddLabel).find(CHECKBOX).exists()).toBe(false);
  });
});

describe('priority switch', () => {
  it('shows and saves the account setting', async () => {
    state.account = reactive({ settings: { magpie_sets_priority: false } });
    state.update = vi.fn();
    const wrapper = shallowMount(PrioritySwitch);
    const control = wrapper.findComponent(Switch);
    expect(control.props('modelValue')).toBe(false);
    control.vm.$emit('update:modelValue', true);
    await flushPromises();
    expect(state.update).toHaveBeenCalledWith({ magpie_sets_priority: true });
  });
});
