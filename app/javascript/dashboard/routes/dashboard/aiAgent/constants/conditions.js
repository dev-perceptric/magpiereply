import { CHANNEL_NAMES } from './channels';
import { MAX_CONDITION_VALUE } from './limits';

export const FIELD_CHANNEL = 'channel';
// Attributes and the channel have a fixed set of values, so only is and is not make sense.
export const SIMPLE_OPS = ['is', 'is_not'];
export const CUSTOMER_OPS = [
  'is',
  'is_not',
  'contains',
  'greater_than',
  'less_than',
];

// The choices a condition can use: { attributes: [{ field, label, values }], customer: [{ field, label }] }.
export const fieldKind = field => {
  if (field === FIELD_CHANNEL) return 'channel';
  return field.startsWith('customer:') ? 'customer' : 'attribute';
};

export const opsFor = field =>
  fieldKind(field) === 'customer' ? CUSTOMER_OPS : SIMPLE_OPS;

// The values to pick from as { value, label }, or null when the value is typed.
export const valueOptions = (field, fields) => {
  const kind = fieldKind(field);
  if (kind === 'channel') {
    return Object.entries(CHANNEL_NAMES).map(([value, label]) => ({
      value,
      label,
    }));
  }
  if (kind !== 'attribute') return null;
  const names = fields.attributes.find(f => f.field === field)?.values ?? [];
  return names.map(name => ({ value: name, label: name }));
};

export const fieldKnown = (field, fields) =>
  field === FIELD_CHANNEL ||
  [...fields.attributes, ...fields.customer].some(f => f.field === field);

// What is wrong with a condition, as a key into AI_AGENT.ESCALATION.CONDITION.PROBLEMS, or ''.
export const conditionProblem = ({ field, op, value }, fields) => {
  if (!field) return 'PICK';
  if (!fieldKnown(field, fields)) return 'GONE';
  if (!opsFor(field).includes(op)) return 'PICK';
  if (!value.trim()) return 'VALUE';
  const options = valueOptions(field, fields);
  if (options && !options.some(o => o.value === value)) return 'VALUE_GONE';
  if (value.length > MAX_CONDITION_VALUE) return 'VALUE_LONG';
  return '';
};
