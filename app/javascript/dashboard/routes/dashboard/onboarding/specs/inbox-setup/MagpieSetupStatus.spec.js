import { flushPromises, mount } from '@vue/test-utils';
import aiAgentAPI from 'dashboard/api/aiAgent';
import MagpieSetupStatus from '../../inbox-setup/MagpieSetupStatus.vue';

vi.mock('dashboard/api/aiAgent', () => ({
  default: { show: vi.fn(), sources: vi.fn() },
}));

const mountRow = async () => {
  const wrapper = mount(MagpieSetupStatus);
  await flushPromises();
  return wrapper;
};

describe('Onboarding → Magpie AI row', () => {
  beforeEach(() => vi.clearAllMocks());

  it('shows Magpie turning on until the sign-up job connects it', async () => {
    aiAgentAPI.show.mockResolvedValue({
      data: { available: true, enabled: false },
    });
    const wrapper = await mountRow();

    expect(wrapper.text()).toContain(
      'ONBOARDING_INBOX_SETUP.CREATED_FOR_YOU.MAGPIE_TURNING_ON'
    );
    expect(aiAgentAPI.sources).not.toHaveBeenCalled();
  });

  it('shows the website being read', async () => {
    aiAgentAPI.show.mockResolvedValue({
      data: { available: true, enabled: true },
    });
    aiAgentAPI.sources.mockResolvedValue({
      data: { sources: [{ id: 1, kind: 'website', status: 'reading' }] },
    });
    const wrapper = await mountRow();

    expect(wrapper.text()).toContain(
      'ONBOARDING_INBOX_SETUP.CREATED_FOR_YOU.MAGPIE_READING'
    );
  });

  it('is ready once the website has been read', async () => {
    aiAgentAPI.show.mockResolvedValue({
      data: { available: true, enabled: true },
    });
    aiAgentAPI.sources.mockResolvedValue({
      data: {
        sources: [{ id: 1, kind: 'website', status: 'ready', pages: 38 }],
      },
    });
    const wrapper = await mountRow();

    expect(wrapper.text()).toContain(
      'ONBOARDING_INBOX_SETUP.CREATED_FOR_YOU.MAGPIE_READY_PAGES'
    );
    expect(wrapper.find('.i-lucide-check').exists()).toBe(true);
  });

  it('hides itself when the install has no Magpie agent', async () => {
    aiAgentAPI.show.mockResolvedValue({ data: { available: false } });
    const wrapper = await mountRow();

    expect(wrapper.text()).toBe('');
  });
});
