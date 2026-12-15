import { flushPromises, mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import ContactsAPI from 'dashboard/api/contacts';
import ContactPicker from '../components/ContactPicker.vue';

withFullI18n();

vi.mock('dashboard/api/contacts', () => ({ default: { search: vi.fn() } }));

const contact = (id, name) => ({ id, name, email: `${name}@example.com` });

describe('ContactPicker', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
  });
  afterEach(() => vi.useRealTimers());

  const typeInto = async (wrapper, text) => {
    await wrapper.find('input').setValue(text);
    vi.advanceTimersByTime(300);
    await flushPromises();
  };

  it('searches after two characters and emits the pick', async () => {
    ContactsAPI.search.mockResolvedValue({
      data: { payload: [contact(5, 'Ada'), contact(6, 'Adam')] },
    });
    const wrapper = mount(ContactPicker, { props: { modelValue: null } });

    await typeInto(wrapper, 'a');
    expect(ContactsAPI.search).not.toHaveBeenCalled();

    await typeInto(wrapper, 'ad');
    expect(ContactsAPI.search).toHaveBeenCalledTimes(1);
    expect(ContactsAPI.search.mock.calls[0][0]).toBe('ad');

    await wrapper.findAll('li button')[0].trigger('click');
    expect(wrapper.emitted('update:modelValue')[0]).toEqual([
      { id: 5, name: 'Ada', email: 'Ada@example.com' },
    ]);
    expect(wrapper.findAll('li')).toHaveLength(0);
  });

  it('waits 300 ms and shows at most 8 results', async () => {
    ContactsAPI.search.mockResolvedValue({
      data: {
        payload: Array.from({ length: 12 }, (_, i) =>
          contact(i + 1, `Ann${i}`)
        ),
      },
    });
    const wrapper = mount(ContactPicker, { props: { modelValue: null } });

    await wrapper.find('input').setValue('an');
    vi.advanceTimersByTime(299);
    expect(ContactsAPI.search).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    await flushPromises();
    expect(wrapper.findAll('li')).toHaveLength(8);
  });

  it('says so when nobody matches', async () => {
    ContactsAPI.search.mockResolvedValue({ data: { payload: [] } });
    const wrapper = mount(ContactPicker, { props: { modelValue: null } });
    await typeInto(wrapper, 'zz');
    expect(wrapper.text()).toContain('No contacts found.');
  });

  it('clears the pick', async () => {
    const wrapper = mount(ContactPicker, {
      props: { modelValue: contact(5, 'Ada') },
    });
    expect(wrapper.find('input').element.value).toBe('Ada');
    await wrapper
      .findAll('button')
      .find(b => b.text() === 'Clear')
      .trigger('click');
    expect(wrapper.emitted('update:modelValue')[0]).toEqual([null]);
  });
});
