import { flushPromises, mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import { useAlert } from 'dashboard/composables';
import MagpieActions from '../components/MagpieActions.vue';

withFullI18n();

vi.mock('dashboard/composables', () => ({ useAlert: vi.fn() }));
vi.mock('dashboard/api/aiAgent', () => ({
  default: { actions: vi.fn(), decideAction: vi.fn() },
}));

const ACTION = {
  id: 7,
  kind: 'stripe_refund',
  status: 'awaiting_approval',
  amount: '$34.00',
  original: { id: 'pi_1', created: 1766221200, description: 'Order 1' },
  target: { id: 'pi_2', created: 1766221260, description: 'Order 1' },
  warnings: ['There are 3 matching payments. This refunds one of them.'],
  reason: null,
  decided_by: null,
  customer_message: 'Your refund is on its way.',
  fingerprint: 'abc',
  stripe_url: 'https://dashboard.stripe.com/payments/pi_2',
  can_decide: true,
};

const mountCards = async actions => {
  aiAgentAPI.actions.mockResolvedValue({ data: { actions } });
  const wrapper = mount(MagpieActions, {
    props: { conversationId: 55, lastMessageId: 1 },
  });
  await flushPromises();
  return wrapper;
};
const button = (wrapper, text) =>
  wrapper.findAll('button').find(item => item.text() === text);

describe('MagpieActions', () => {
  beforeEach(() => vi.clearAllMocks());

  it('shows nothing without refunds, or when they cannot be read', async () => {
    expect((await mountCards([])).find('section').exists()).toBe(false);
    aiAgentAPI.actions.mockRejectedValue(new Error('down'));
    const wrapper = mount(MagpieActions, { props: { conversationId: 55 } });
    await flushPromises();
    expect(wrapper.find('section').exists()).toBe(false);
  });

  it('shows both payments and the warnings, and approves with the edited message', async () => {
    const wrapper = await mountCards([ACTION]);
    expect(wrapper.text()).toContain('First payment');
    expect(wrapper.text()).toContain('Duplicate to refund');
    expect(wrapper.text()).toContain('There are 3 matching payments.');

    await wrapper.find('textarea').setValue('All done, Maya!');
    aiAgentAPI.decideAction.mockResolvedValue({
      data: { action: { ...ACTION, status: 'by_hand', decided_by: 'Dana' } },
    });
    await button(wrapper, 'Approve $34.00').trigger('click');
    await flushPromises();

    expect(aiAgentAPI.decideAction).toHaveBeenCalledWith(7, 'approve', {
      conversationId: 55,
      fingerprint: 'abc',
      customerMessage: 'All done, Maya!',
    });
    expect(wrapper.text()).toContain('Dana approved the $34.00 refund.');
    expect(wrapper.find('a').attributes('href')).toBe(ACTION.stripe_url);
    expect(button(wrapper, "I've refunded it")).toBeTruthy();
  });

  it('shows what a change is about, and tries a failed one again', async () => {
    const change = {
      ...ACTION,
      kind: 'connector_change',
      name: 'Skip a delivery',
      values: [
        { label: 'Customer', value: 'maya@example.com' },
        { label: 'Box number', value: '42' },
      ],
      original: null,
      target: null,
      warnings: [],
    };
    const wrapper = await mountCards([change]);
    expect(wrapper.find('h3').text()).toBe('Skip a delivery: needs approval');
    expect(wrapper.find('dl').text()).toContain('Box number');
    aiAgentAPI.decideAction.mockResolvedValue({
      data: {
        action: { ...change, status: 'failed', reason: 'Check there first.' },
      },
    });
    await button(wrapper, 'Approve').trigger('click');
    await flushPromises();
    expect(wrapper.text()).toContain("Skip a delivery: didn't go through");
    expect(wrapper.text()).toContain('Check there first.');
    expect(button(wrapper, 'Try again')).toBeTruthy();
  });

  it('has no buttons for people who cannot decide', async () => {
    const wrapper = await mountCards([{ ...ACTION, can_decide: false }]);
    expect(wrapper.text()).toContain('needs approval');
    expect(wrapper.findAll('button')).toHaveLength(0);
    expect(wrapper.find('textarea').exists()).toBe(false);
  });

  it('will not approve without a message', async () => {
    const wrapper = await mountCards([ACTION]);
    await wrapper.find('textarea').setValue('  ');
    expect(
      button(wrapper, 'Approve $34.00').attributes('disabled')
    ).toBeDefined();
  });

  it('says who was first, and shows the refund as it is now', async () => {
    const wrapper = await mountCards([ACTION]);
    aiAgentAPI.decideAction.mockRejectedValue({
      response: { data: { error: 'Sam already rejected this.' } },
    });
    aiAgentAPI.actions.mockResolvedValue({
      data: {
        actions: [{ ...ACTION, status: 'rejected', decided_by: 'Sam' }],
      },
    });
    await button(wrapper, 'Approve $34.00').trigger('click');
    await flushPromises();
    expect(useAlert).toHaveBeenCalledWith('Sam already rejected this.');
    expect(wrapper.text()).toContain('Sam rejected the $34.00 refund');
  });

  it('keeps a half-written message when a new message comes in', async () => {
    const wrapper = await mountCards([ACTION]);
    await wrapper.find('textarea').setValue('Hi Maya');
    await wrapper.setProps({ lastMessageId: 2 });
    await flushPromises();
    expect(aiAgentAPI.actions).toHaveBeenCalledTimes(2);
    expect(wrapper.find('textarea').element.value).toBe('Hi Maya');
  });

  it('drops the answer for a conversation that is no longer open', async () => {
    let answer;
    aiAgentAPI.actions.mockReturnValueOnce(
      new Promise(resolve => {
        answer = resolve;
      })
    );
    const wrapper = mount(MagpieActions, { props: { conversationId: 55 } });
    aiAgentAPI.actions.mockResolvedValue({ data: { actions: [] } });
    await wrapper.setProps({ conversationId: 56 });
    answer({ data: { actions: [ACTION] } });
    await flushPromises();
    expect(wrapper.find('section').exists()).toBe(false);
  });

  it.each([
    ['settling', 'with the bank'],
    ['succeeded', '$34.00 refunded'],
    ['already_done', 'already refunded'],
    ['declined', "doesn't want"],
    ['expired', 'expired'],
    ['blocked', 'stopped'],
    ['failed', 'Try again'],
  ])('has words for %s', async (status, text) => {
    const wrapper = await mountCards([{ ...ACTION, status }]);
    expect(wrapper.text()).toContain(text);
  });
});
