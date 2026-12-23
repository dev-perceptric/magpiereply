import { flushPromises, shallowMount } from '@vue/test-utils';
import { ref } from 'vue';
import aiAgentAPI from 'dashboard/api/aiAgent';
import InboxSetup from '../InboxSetup.vue';
import OnboardingLayout from '../shared/OnboardingLayout.vue';

const push = vi.fn();
const finishOnboarding = vi.fn();
const dispatch = vi.fn();

vi.mock('vue-router', async importOriginal => ({
  ...(await importOriginal()),
  useRouter: () => ({ push }),
}));
vi.mock('dashboard/api/aiAgent', () => ({ default: { show: vi.fn() } }));
vi.mock('dashboard/composables', () => ({
  useAlert: vi.fn(),
  useTrack: vi.fn(),
}));
vi.mock('dashboard/composables/store', () => ({
  useStore: () => ({ dispatch }),
  useMapGetter: () => ref([]),
}));
vi.mock('dashboard/composables/useConfig', () => ({
  useConfig: () => ({ isEnterprise: false }),
}));
vi.mock('dashboard/composables/useAccount', () => ({
  useAccount: () => ({
    accountId: ref(1),
    currentAccount: ref({}),
    finishOnboarding,
    isMetaInboxCreationDisabled: ref(false),
  }),
}));
vi.mock('../inbox-setup/useChannelConnect', () => ({
  useChannelConnect: () => ({}),
}));
vi.mock('../inbox-setup/useDetectedChannels', () => ({
  useDetectedChannels: () => ({
    displayedChannels: ref([]),
    remainingChannels: ref([]),
    connectedInbox: () => null,
    hasDetectedChannels: ref(false),
  }),
}));

const finish = async event => {
  const wrapper = shallowMount(InboxSetup);
  wrapper.findComponent(OnboardingLayout).vm.$emit(event);
  await flushPromises();
};

describe('the end of sign-up', () => {
  it('Continue opens the setup wizard', async () => {
    aiAgentAPI.show.mockResolvedValue({ data: { available: true } });
    await finish('continue');
    expect(finishOnboarding).toHaveBeenCalledWith({
      onboarding_step: 'inbox_setup',
    });
    expect(push).toHaveBeenCalledWith({
      name: 'ai_agent_setup',
      params: { accountId: 1 },
    });
  });

  it('Skip goes to the inbox', async () => {
    aiAgentAPI.show.mockResolvedValue({ data: { available: true } });
    await finish('skip');
    expect(push).toHaveBeenCalledWith({
      name: 'home',
      params: { accountId: 1 },
    });
  });

  it('Continue goes to the inbox when there is no agent or it cannot be reached', async () => {
    aiAgentAPI.show.mockResolvedValue({ data: { available: false } });
    await finish('continue');
    expect(push).toHaveBeenLastCalledWith({
      name: 'home',
      params: { accountId: 1 },
    });
    aiAgentAPI.show.mockRejectedValue(new Error('502'));
    await finish('continue');
    expect(push).toHaveBeenLastCalledWith({
      name: 'home',
      params: { accountId: 1 },
    });
  });
});
