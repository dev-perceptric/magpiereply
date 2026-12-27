import { mount } from '@vue/test-utils';
import AgentMessage from '../AgentMessage.vue';

const sources = [
  { title: 'Shipping', url: 'https://shop.test/shipping' },
  { title: '', url: 'https://shop.test/returns' },
];

const mountMessage = (sender, contentAttributes = {}) =>
  mount(AgentMessage, {
    props: {
      message: {
        id: 1,
        attachments: [],
        content: 'Yes, we ship to Canada.',
        content_attributes: contentAttributes,
        content_type: 'text',
        message_type: 1,
        sender: { name: 'Magpie AI', avatar_url: '', ...sender },
        showAvatar: true,
      },
    },
    global: {
      mocks: { $t: key => key },
      stubs: { Avatar: true, MessageReplyButton: true },
      directives: { dompurifyHtml: () => {} },
    },
  });

describe("Magpie's answers in website chat", () => {
  beforeEach(() => {
    window.chatwootWebChannel = {
      avatarUrl: '',
      enabledFeatures: [],
      websiteName: 'Shop',
    };
  });

  afterEach(() => {
    delete window.chatwootWebChannel;
  });

  it('carry the AI label only when the channel asks for it', () => {
    expect(mountMessage({ ai_label: true }).find('.agent-name').text()).toBe(
      'Magpie AI AI_LABEL'
    );
    expect(mountMessage({}).find('.agent-name').text()).toBe('Magpie AI');
  });

  it('list the pages they came from', () => {
    const links = mountMessage({}, { magpie_sources: sources }).findAll('a');
    expect(links.map(link => link.attributes('href'))).toEqual([
      'https://shop.test/shipping',
      'https://shop.test/returns',
    ]);
    expect(links.map(link => link.text())).toEqual([
      'Shipping',
      'https://shop.test/returns',
    ]);
    expect(mountMessage({}).findAll('a')).toHaveLength(0);
  });
});
