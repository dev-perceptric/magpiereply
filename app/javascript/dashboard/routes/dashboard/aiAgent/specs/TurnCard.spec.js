import { mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import TurnCard from '../components/TurnCard.vue';
import { safeUrl } from '../helpers/safeUrl';

withFullI18n();

// eslint-disable-next-line no-script-url
const UNSAFE = 'javascript:alert(1)';

const turn = (over = {}) => ({
  id: 9,
  conversation_id: 41,
  engine: 'magpie',
  outcome: 'replied',
  customer_message: 'Where is my refund?',
  reply: 'It takes 5 days.',
  created_at: '2026-12-21T10:00:00.000Z',
  ...over,
});

describe('TurnCard', () => {
  it('a link to an unsafe address renders as text', () => {
    const wrapper = mount(TurnCard, {
      props: {
        turn: turn({
          sources: [
            { id: 1, title: 'Refund policy', url: 'https://example.com/r' },
            { id: 2, title: 'Bad page', url: UNSAFE },
          ],
        }),
      },
    });
    const sources = wrapper.find('[data-test="sources"]');
    expect(sources.findAll('a').map(a => a.text())).toEqual(['Refund policy']);
    expect(sources.text()).toContain('Bad page');
  });

  it('shares one rule for what a safe address is', () => {
    expect(safeUrl('https://example.com/r')).toBe('https://example.com/r');
    expect(safeUrl('http://example.com')).toBe('http://example.com');
    [UNSAFE, 'data:text/html,hi', '/relative', '', null].forEach(value =>
      expect(safeUrl(value)).toBe(null)
    );
  });

  const fixButton = wrapper =>
    wrapper.findAll('button').find(b => b.text() === 'Fix this');

  it('fix this opens Ask AI with the turn', async () => {
    const openAskAi = vi.fn();
    const wrapper = mount(TurnCard, {
      props: { turn: turn() },
      global: { provide: { aiAgent: { openAskAi } } },
    });
    expect(wrapper.attributes('id')).toBe('turn-9');
    await fixButton(wrapper).trigger('click');
    expect(openAskAi).toHaveBeenCalledWith({
      turn: {
        id: 9,
        conversation_id: 41,
        created_at: '2026-12-21T10:00:00.000Z',
      },
    });
  });

  it('has nothing to fix on a turn Magpie never answered', () => {
    const wrapper = mount(TurnCard, {
      props: { turn: turn({ engine: 'none', outcome: 'monthly_limit' }) },
    });
    expect(fixButton(wrapper)).toBeUndefined();
  });
});
