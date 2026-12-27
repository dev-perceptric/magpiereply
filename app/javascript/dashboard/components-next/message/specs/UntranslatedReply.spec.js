import { mount } from '@vue/test-utils';
import { ref } from 'vue';
import UntranslatedReply from '../UntranslatedReply.vue';

const dispatch = vi.fn();
vi.mock('dashboard/composables/store', () => ({
  useStore: () => ({ dispatch }),
}));
vi.mock('vue-i18n', async importOriginal => ({
  ...(await importOriginal()),
  useI18n: () => ({ t: key => key }),
}));
vi.mock('../provider.js', () => ({
  useMessageContext: () => ({ id: ref('temp-1'), conversationId: ref(7) }),
}));

describe('UntranslatedReply', () => {
  it('sends again, translated or as written, whichever the teammate picks', async () => {
    const wrapper = mount(UntranslatedReply);
    expect(wrapper.text()).toContain(
      'CONVERSATION.UNTRANSLATED_REPLY.NOT_SENT'
    );
    const [tryAgain, asWritten] = wrapper.findAll('button');

    await tryAgain.trigger('click');
    await asWritten.trigger('click');

    const reply = { conversationId: 7, messageId: 'temp-1' };
    expect(dispatch.mock.calls).toEqual([
      ['resendUntranslatedReply', { ...reply, asWritten: false }],
      ['resendUntranslatedReply', { ...reply, asWritten: true }],
    ]);
  });
});
