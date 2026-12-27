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
};

const mountRow = (rules = {}) =>
  mount(ChannelModeRow, {
    props: {
      inbox: { id: 1, name: 'Site', channel_type: 'Channel::Email' },
      rules: { ...RULES, ...rules },
    },
    global: { stubs: { RouterLink: true }, directives: { tooltip: () => {} } },
  });
const button = (wrapper, label) =>
  wrapper.findAll('button').find(item => item.text() === label);
const openOptions = wrapper => button(wrapper, 'Options').trigger('click');
const changes = wrapper => wrapper.emitted('change')?.map(([value]) => value);

describe('Channel options', () => {
  it('shows only once Magpie answers on its own, and stays folded at first', async () => {
    expect(button(mountRow({ mode: 'draft' }), 'Options')).toBeUndefined();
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

  it('saves the closing message with its button', async () => {
    const wrapper = mountRow();
    await openOptions(wrapper);
    expect(button(wrapper, 'Save')).toBeUndefined();
    await wrapper.find('textarea').setValue(' Closing for now. ');
    await button(wrapper, 'Save').trigger('click');
    expect(changes(wrapper)).toEqual([{ quiet_message: 'Closing for now.' }]);
  });

  it('has no closing message while the quiet check is off', async () => {
    const wrapper = mountRow({ quiet_action: 'off' });
    await openOptions(wrapper);
    expect(selectValue(menuSelect(wrapper, 'quiet'))).toBe('0');
    expect(wrapper.find('textarea').exists()).toBe(false);
  });
});
