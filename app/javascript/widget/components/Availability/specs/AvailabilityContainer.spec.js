import { mount } from '@vue/test-utils';
import { createStore } from 'vuex';
import { createI18n } from 'vue-i18n';
import en from 'widget/i18n/locale/en.json';
import AvailabilityContainer from '../AvailabilityContainer.vue';

const mountHeader = ({ magpieAnswersNow, status }) => {
  window.chatwootWebChannel = { workingHoursEnabled: false, magpieAnswersNow };
  return mount(AvailabilityContainer, {
    props: { agents: [] },
    global: {
      plugins: [
        createI18n({ legacy: false, locale: 'en', messages: { en } }),
        createStore({
          getters: {
            'appConfig/getAvailableMessage': () => '',
            'appConfig/getUnavailableMessage': () => '',
            'conversationAttributes/getConversationParams': () => ({ status }),
          },
        }),
      ],
    },
  }).text();
};

describe('the status in the chat header with no teammate online', () => {
  afterEach(() => {
    delete window.chatwootWebChannel;
  });

  it.each(['', 'pending', 'resolved'])(
    'says replies come right away while Magpie answers (status "%s")',
    status => {
      const text = mountHeader({ magpieAnswersNow: true, status });
      expect(text).toContain('We are online');
      expect(text).toContain('Replies right away');
      expect(text).not.toContain('away at the moment');
    }
  );

  it('shows when the team is around once the chat is with them', () => {
    const text = mountHeader({ magpieAnswersNow: true, status: 'open' });
    expect(text).toContain('We are away at the moment');
  });

  it('shows when the team is around on a channel Magpie does not answer', () => {
    const text = mountHeader({ magpieAnswersNow: false, status: '' });
    expect(text).toContain('We are away at the moment');
  });
});
