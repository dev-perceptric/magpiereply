import { flushPromises, mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import aiAgentAPI from 'dashboard/api/aiAgent';
import TryPanel from '../components/TryPanel.vue';

withFullI18n();

vi.mock('dashboard/api/aiAgent', () => ({ default: { preview: vi.fn() } }));

const answer = (reply, steps = []) => ({
  data: {
    reply,
    steps: steps.map(label => ({ label })),
    sources: [],
    handoff: false,
  },
});

const send = async (wrapper, text) => {
  await wrapper.find('input[name="message"]').setValue(text);
  await wrapper.find('form').trigger('submit');
  await flushPromises();
};

describe('TryPanel', () => {
  it('sends the whole chat', async () => {
    aiAgentAPI.preview
      .mockResolvedValueOnce(answer('Which order?'))
      .mockResolvedValueOnce(answer('Refunded.'));
    const wrapper = mount(TryPanel);
    await send(wrapper, 'I was charged twice');
    await send(wrapper, 'Order 1042');
    expect(aiAgentAPI.preview.mock.calls[1][0].messages).toEqual([
      { role: 'customer', content: 'I was charged twice' },
      { role: 'magpie', content: 'Which order?' },
      { role: 'customer', content: 'Order 1042' },
    ]);
    expect(wrapper.text()).toContain('Refunded.');
  });

  it('uses unpublished changes by default', async () => {
    aiAgentAPI.preview.mockResolvedValue(answer('Hi.'));
    const wrapper = mount(TryPanel);
    await send(wrapper, 'Hello');
    expect(aiAgentAPI.preview.mock.calls[0][0].useDraft).toBe(true);
    await wrapper.find('input[name="use-draft"]').setValue(false);
    await send(wrapper, 'Hello again');
    expect(aiAgentAPI.preview.mock.calls[1][0].useDraft).toBe(false);
  });

  it('chats as a signed-in customer with their email', async () => {
    aiAgentAPI.preview.mockResolvedValue(answer('Hi.'));
    const wrapper = mount(TryPanel);
    await wrapper.find('input[name="email"]').setValue('maya@example.com');
    await send(wrapper, 'Hello');
    expect(aiAgentAPI.preview.mock.calls[0][0].customer).toEqual({
      email: 'maya@example.com',
      verified: true,
    });
    await wrapper.find('input[value="visitor"]').setValue(true);
    await send(wrapper, 'Hello');
    expect(aiAgentAPI.preview.mock.calls[1][0].customer).toEqual({
      verified: false,
    });
  });

  it('lists what Magpie did', async () => {
    aiAgentAPI.preview.mockResolvedValue(
      answer('I found the duplicate.', [
        'Looked up recent charges',
        'Would refund $34.00 (preview)',
      ])
    );
    const wrapper = mount(TryPanel);
    await send(wrapper, 'I was charged twice');
    const steps = wrapper.findAll('[data-step]').map(step => step.text());
    expect(steps).toEqual([
      'Looked up recent charges',
      'Would refund $34.00 (preview)',
    ]);
    expect(wrapper.html().indexOf('Would refund')).toBeLessThan(
      wrapper.html().indexOf('I found the duplicate.')
    );
  });

  it('shows the hourly limit message', async () => {
    aiAgentAPI.preview.mockRejectedValue({
      response: {
        status: 429,
        data: {
          error: 'You can try 60 messages an hour. Try again in a few minutes.',
        },
      },
    });
    const wrapper = mount(TryPanel);
    await send(wrapper, 'Hello');
    expect(wrapper.find('[role="alert"]').text()).toBe(
      'You can try 60 messages an hour. Try again in a few minutes.'
    );
  });

  it('starts over', async () => {
    aiAgentAPI.preview.mockResolvedValue(answer('Hi.'));
    const wrapper = mount(TryPanel);
    await send(wrapper, 'Hello');
    await wrapper
      .findAll('button')
      .find(button => button.text() === 'Start over')
      .trigger('click');
    expect(wrapper.text()).not.toContain('Hi.');
  });

  it('leaves out its own title inside a panel that already has one', () => {
    const wrapper = mount(TryPanel, { props: { showTitle: false } });
    expect(wrapper.find('h2').exists()).toBe(false);
    expect(wrapper.text()).toContain('Start over');
    expect(wrapper.find('section').attributes('aria-label')).toBe('Try Magpie');
  });
});
