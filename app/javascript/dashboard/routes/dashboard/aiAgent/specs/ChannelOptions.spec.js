import { mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import ChannelModeRow from '../components/ChannelModeRow.vue';
import {
  menuSelect,
  optionLabels,
  pickOption,
  selectValue,
} from './menuSelect';

withFullI18n();

const RULES = {
  mode: 'auto',
  audience: 'everyone',
  max_replies: 2,
  quiet_action: 'review',
  quiet_minutes: 60,
  quiet_message: '',
  hours: 'anytime',
  handoff_message: '',
  hold_templates: false,
  ai_label: true,
  show_sources: false,
  read_pictures: false,
  read_voice_notes: false,
};

const mountRow = (rules = {}, inbox = {}) =>
  mount(ChannelModeRow, {
    props: {
      inbox: {
        id: 1,
        name: 'Site',
        channel_type: 'Channel::WebWidget',
        working_hours_enabled: true,
        ...inbox,
      },
      rules: { ...RULES, ...rules },
    },
    global: { stubs: { RouterLink: true }, directives: { tooltip: () => {} } },
  });
const button = (wrapper, label) =>
  wrapper.findAll('button').find(item => item.text() === label);
const openOptions = wrapper => button(wrapper, 'Options').trigger('click');
const changes = wrapper => wrapper.emitted('change')?.map(([value]) => value);

describe('Channel options', () => {
  it('shows once a channel is on, with only the hours in Draft', async () => {
    expect(button(mountRow({ mode: 'off' }), 'Options')).toBeUndefined();
    const wrapper = mountRow({ mode: 'draft' });
    await openOptions(wrapper);
    expect(selectValue(menuSelect(wrapper, 'hours'))).toBe('anytime');
    expect(menuSelect(wrapper, 'quiet').exists()).toBe(false);
    expect(wrapper.find('textarea').exists()).toBe(false);
  });

  it('stays folded at first', async () => {
    const wrapper = mountRow();
    expect(menuSelect(wrapper, 'quiet').exists()).toBe(false);
    await openOptions(wrapper);
    expect(selectValue(menuSelect(wrapper, 'max_replies'))).toBe('2');
    expect(selectValue(menuSelect(wrapper, 'quiet'))).toBe('60');
  });

  it('saves the reply limit and the quiet check as they are picked', async () => {
    const wrapper = mountRow();
    await openOptions(wrapper);
    const quiet = menuSelect(wrapper, 'quiet');
    expect((await optionLabels(quiet)).slice(0, 4)).toEqual([
      'Leave the chat open',
      'Check after 10 minutes',
      'Check after 30 minutes',
      'Check after 1 hour',
    ]);
    await pickOption(menuSelect(wrapper, 'max_replies'), 5);
    await pickOption(quiet, 30);
    await pickOption(quiet, 0);
    expect(changes(wrapper)).toEqual([
      { max_replies: 5 },
      { quiet_action: 'review', quiet_minutes: 30 },
      { quiet_action: 'off' },
    ]);
  });

  it('saves the closing and hand-off messages with their own buttons', async () => {
    const wrapper = mountRow();
    await openOptions(wrapper);
    const closing = wrapper.find('[data-test="quiet-message"]');
    const handoff = wrapper.find('[data-test="handoff-message"]');
    expect(button(wrapper, 'Save')).toBeUndefined();
    await closing.find('textarea').setValue(' Closing for now. ');
    await button(closing, 'Save').trigger('click');
    await handoff.find('textarea').setValue('One moment.');
    await button(handoff, 'Save').trigger('click');
    expect(changes(wrapper)).toEqual([
      { quiet_message: 'Closing for now.' },
      { handoff_message: 'One moment.' },
    ]);
  });

  it('has no closing message while the quiet check is off', async () => {
    const wrapper = mountRow({ quiet_action: 'off' });
    await openOptions(wrapper);
    expect(selectValue(menuSelect(wrapper, 'quiet'))).toBe('0');
    expect(wrapper.find('[data-test="quiet-message"]').exists()).toBe(false);
  });

  it('says so when business hours are off for the channel', async () => {
    const wrapper = mountRow({ hours: 'after_hours' });
    await openOptions(wrapper);
    expect(wrapper.find('[data-test="no-hours"]').exists()).toBe(false);
    await wrapper.setProps({
      inbox: { ...wrapper.props('inbox'), working_hours_enabled: false },
    });
    expect(wrapper.find('[data-test="no-hours"]').text()).toContain(
      'Business hours are off for this channel'
    );
  });

  it('switches the looks, and offers the website ones only on websites', async () => {
    const wrapper = mountRow();
    await openOptions(wrapper);
    await wrapper.find('[data-test="hold_templates"] button').trigger('click');
    await wrapper.find('[data-test="ai_label"] button').trigger('click');
    expect(changes(wrapper)).toEqual([
      { hold_templates: true },
      { ai_label: false },
    ]);

    const email = mountRow({}, { channel_type: 'Channel::Email' });
    await openOptions(email);
    expect(email.find('[data-test="hold_templates"]').exists()).toBe(true);
    expect(email.find('[data-test="show_sources"]').exists()).toBe(false);
  });

  it('offers pictures in Draft too, and says what the AI will see', async () => {
    const wrapper = mountRow({ mode: 'draft' });
    await openOptions(wrapper);
    await wrapper.find('[data-test="read_pictures"] button').trigger('click');
    expect(changes(wrapper)).toEqual([{ read_pictures: true }]);
    expect(wrapper.find('[data-test="pictures-warning"]').exists()).toBe(false);
    await wrapper.setProps({
      rules: { ...wrapper.props('rules'), read_pictures: true },
    });
    expect(wrapper.find('[data-test="pictures-warning"]').exists()).toBe(true);
  });

  it('offers voice notes only once speech to text is set up', async () => {
    const wrapper = mountRow();
    await openOptions(wrapper);
    expect(wrapper.find('[data-test="read_voice_notes"]').exists()).toBe(false);
    await wrapper.setProps({ readsVoiceNotes: true });
    expect(wrapper.find('[data-test="read_voice_notes"]').exists()).toBe(true);
  });
});
