import { mount } from '@vue/test-utils';
import EmptyStateLayout from '../EmptyStateLayout.vue';

const HairlineFigure = {
  name: 'HairlineFigure',
  props: ['name', 'tone', 'once'],
  template: '<i />',
};
const Policy = {
  name: 'Policy',
  props: ['permissions'],
  template: '<div data-test="policy"><slot /></div>',
};

const render = (props, slots) =>
  mount(EmptyStateLayout, {
    props: { figure: 'index', title: 'No contacts yet', ...props },
    slots,
    global: { stubs: { HairlineFigure, Policy } },
  });

describe('EmptyStateLayout', () => {
  it('shows the drawing, a title and one helpful line', () => {
    const wrapper = render({ subtitle: 'Add your first one.' });
    expect(wrapper.findComponent(HairlineFigure).props()).toMatchObject({
      name: 'index',
      tone: 'blue',
    });
    expect(wrapper.find('h2').text()).toBe('No contacts yet');
    expect(wrapper.find('p').text()).toBe('Add your first one.');
  });

  it('leaves out the line and the actions when there are none', () => {
    const wrapper = render();
    expect(wrapper.find('p').exists()).toBe(false);
    expect(wrapper.find('[data-test="policy"]').exists()).toBe(false);
  });

  it('shows actions to everyone when no permission is asked for', () => {
    const wrapper = render({}, { actions: '<button>Add contact</button>' });
    expect(wrapper.findComponent(Policy).exists()).toBe(false);
    expect(wrapper.find('button').text()).toBe('Add contact');
  });

  it('shows actions only to people who can use them', () => {
    const wrapper = render(
      { actionPerms: ['administrator'] },
      { actions: '<button>Add contact</button>' }
    );
    expect(wrapper.findComponent(Policy).props('permissions')).toEqual([
      'administrator',
    ]);
    expect(wrapper.find('button').text()).toBe('Add contact');
  });
});
