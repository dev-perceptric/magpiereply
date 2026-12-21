import { flushPromises, mount } from '@vue/test-utils';
import { withFullI18n } from 'test-i18n';
import RuleEditor from '../components/RuleEditor.vue';
import { menuSelect, menuSelects, optionLabels } from './menuSelect';

withFullI18n();

const fields = {
  attributes: [
    {
      field: 'attribute:urgency',
      label: 'Urgency',
      values: ['Normal', 'Urgent'],
    },
  ],
  customer: [{ field: 'customer:country', label: 'Country' }],
};
const teams = [{ id: 3, name: 'Billing' }];

const mountEditor = async initial => {
  const mounted = mount(RuleEditor, {
    attachTo: document.body,
    props: { initial, fields, teams },
    global: {
      stubs: {
        OnClickOutside: { template: '<div><slot /></div>' },
        TeleportWithDirection: { template: '<div><slot /></div>' },
      },
    },
  });
  await flushPromises();
  return mounted;
};

const existing = (conditions, over = {}) => ({
  id: 'r1',
  name: 'Rule',
  enabled: true,
  conditions,
  action: { kind: 'stay_silent' },
  ...over,
});

describe('RuleEditor', () => {
  let wrapper;
  const save = () =>
    wrapper.findAll('button').find(b => b.text() === 'Save rule');
  const options = label => optionLabels(menuSelect(wrapper, label));

  beforeEach(() => {
    HTMLDialogElement.prototype.showModal = vi.fn();
    HTMLDialogElement.prototype.close = vi.fn();
  });
  afterEach(() => wrapper?.unmount());

  it('offers only is and is not for attributes', async () => {
    wrapper = await mountEditor(
      existing([{ field: 'attribute:urgency', op: 'is', value: 'Urgent' }])
    );
    expect(await options('Operator')).toEqual(['is', 'is not']);
  });

  it('offers five operators for customer data', async () => {
    wrapper = await mountEditor(
      existing([{ field: 'customer:country', op: 'is', value: 'Canada' }])
    );
    expect(await options('Operator')).toEqual([
      'is',
      'is not',
      'contains',
      'greater than',
      'less than',
    ]);
  });

  it('flags a condition on a removed attribute and blocks Save', async () => {
    wrapper = await mountEditor(
      existing([{ field: 'attribute:gone', op: 'is', value: 'x' }])
    );
    expect(wrapper.text()).toContain(
      'This field no longer exists. Pick another.'
    );
    expect(save().attributes('disabled')).toBe('');
  });

  it('allows up to 5 conditions', async () => {
    wrapper = await mountEditor(null);
    const add = () =>
      wrapper.findAll('button').find(b => b.text() === 'Add condition');
    await Promise.all(Array.from({ length: 4 }, () => add().trigger('click')));
    expect(menuSelects(wrapper, 'Field')).toHaveLength(5);
    expect(add().attributes('disabled')).toBe('');
  });

  it('groups the field choices', async () => {
    wrapper = await mountEditor(null);
    const field = menuSelect(wrapper, 'Field');
    await field.find('button').trigger('click');
    const groups = field.findAll('li[role="presentation"]').map(g => g.text());
    expect(groups).toEqual(['Attributes', 'Customer data', 'Channel']);
  });

  it('keeps Save off until the form is complete', async () => {
    wrapper = await mountEditor(null);
    expect(save().attributes('disabled')).toBe('');
  });
});
