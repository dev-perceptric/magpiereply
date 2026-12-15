import { mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import Procedures from '../pages/Procedures.vue';

withFullI18n();

describe('Train placeholder pages', () => {
  it.each([[Procedures, 'Procedures', 'Write the steps in plain words']])(
    '%# shows its title and empty state',
    (page, title, body) => {
      const wrapper = mount(page);
      expect(wrapper.find('h1').text()).toBe(title);
      expect(wrapper.text()).toContain(body);
    }
  );
});
