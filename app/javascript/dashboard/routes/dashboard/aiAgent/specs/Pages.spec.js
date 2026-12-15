import { mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import Guidance from '../pages/Guidance.vue';
import Attributes from '../pages/Attributes.vue';
import Escalation from '../pages/Escalation.vue';
import Procedures from '../pages/Procedures.vue';

withFullI18n();

describe('Train placeholder pages', () => {
  it.each([
    [Guidance, 'Guidance', 'Tell Magpie how to write and when to ask'],
    [Attributes, 'Attributes', 'Let Magpie tag each chat'],
    [Escalation, 'Escalation', 'Decide when Magpie hands a chat'],
    [Procedures, 'Procedures', 'Write the steps in plain words'],
  ])('%# shows its title and empty state', (page, title, body) => {
    const wrapper = mount(page);
    expect(wrapper.find('h1').text()).toBe(title);
    expect(wrapper.text()).toContain(body);
  });
});
