// The words of an AI draft: which fields to show, what they're called and how each value reads.
const POLICY = 'AI_AGENT.GUIDANCE.EDITOR';
const BASICS = 'AI_AGENT.GUIDANCE.BASICS';
const FIELDS = 'AI_AGENT.REVIEW.FIELDS';

// Every field a draft can change, in the order it shows, with its label key.
const FIELD_LABELS = {
  name: `${BASICS}.NAME`,
  tone: `${BASICS}.TONE`,
  length: `${BASICS}.LENGTH`,
  persona: 'AI_AGENT.AGENT.INSTRUCTIONS.PERSONA',
  company_summary: 'AI_AGENT.AGENT.INSTRUCTIONS.COMPANY_SUMMARY',
  category: `${FIELDS}.CATEGORY`,
  title: `${POLICY}.TITLE`,
  term: 'AI_AGENT.GLOSSARY.EDITOR.TERM',
  question: 'AI_AGENT.TESTS.QUESTIONS.QUESTION',
  when: `${POLICY}.WHEN`,
  condition: 'AI_AGENT.OBSERVATIONS.EDITOR.CONDITION',
  text: `${POLICY}.TEXT`,
  meaning: 'AI_AGENT.GLOSSARY.EDITOR.MEANING',
  expected: 'AI_AGENT.TESTS.QUESTIONS.EXPECTED',
  synonyms: 'AI_AGENT.GLOSSARY.EDITOR.SYNONYMS',
  steps: 'AI_AGENT.PROCEDURES.STEPS',
  weight: `${POLICY}.WEIGHT`,
  priority: `${POLICY}.PRIORITY`,
  raise_effort: `${POLICY}.RAISE_EFFORT`,
  review_tools: `${POLICY}.REVIEW_TOOLS`,
  labels: `${POLICY}.LABELS`,
  links: `${POLICY}.LINKS`,
  observation_ids: `${POLICY}.OBSERVATIONS`,
  saved_reply_ids: `${POLICY}.SAVED_REPLIES`,
  inbox_ids: 'AI_AGENT.PROCEDURES.CHANNELS',
  enabled: `${POLICY}.ON`,
};

// Where "text" means something other than a policy's Do.
const TEXT_LABELS = {
  saved_replies: 'AI_AGENT.SAVED_REPLIES.EDITOR.TEXT',
  escalation: `${FIELDS}.GUIDELINE`,
};

// What a new or removed item always shows under its name.
const ITEM_FIELDS = [
  'when',
  'condition',
  'text',
  'meaning',
  'expected',
  'synonyms',
  'steps',
];

// Its settings, with what each one usually is. Only the ones set to something else show, since Keep saves them all.
const USUAL_SETTINGS = {
  weight: 'medium',
  priority: 0,
  raise_effort: false,
  review_tools: false,
  labels: [],
  links: [],
  observation_ids: [],
  saved_reply_ids: [],
  inbox_ids: 'all',
  enabled: true,
};

// Values the setup stores as words of its own, by field, with where their names live.
const NAMED_VALUES = {
  tone: `${BASICS}.TONES`,
  length: `${BASICS}.LENGTHS`,
  weight: `${POLICY}.WEIGHTS`,
};
// Fields that hold ids, with the list each id belongs to.
export const ID_LISTS = {
  links: 'guidance',
  observation_ids: 'observations',
  saved_reply_ids: 'saved_replies',
  inbox_ids: 'inboxes',
};

const isEmpty = value =>
  value === null ||
  value === undefined ||
  value === '' ||
  (Array.isArray(value) && !value.length);

export const fieldLabel = (section, field) =>
  (field === 'text' && TEXT_LABELS[section]) || FIELD_LABELS[field];

export const nameOf = item => {
  const name = item?.title ?? item?.term ?? item?.question ?? item?.text ?? '';
  return name.split('\n')[0];
};

// The item's own name, or the start of its text when it has none.
export const itemName = change =>
  nameOf(change.before && change.op !== 'add' ? change.before : change.value);

const isUsual = (field, value) =>
  value === undefined ||
  JSON.stringify(value) === JSON.stringify(USUAL_SETTINGS[field]);

// The fields a new or removed item shows. Text is left out when it already serves as the name.
export const itemFields = item => [
  ...ITEM_FIELDS.filter(
    field =>
      !isEmpty(item[field]) &&
      !(field === 'text' && !item.title && !item.text.includes('\n'))
  ),
  ...Object.keys(USUAL_SETTINGS).filter(field => !isUsual(field, item[field])),
];

// The fields an update changes.
export const changedFields = ({ before, value }) =>
  Object.keys(FIELD_LABELS).filter(
    field =>
      field in value &&
      JSON.stringify(value[field]) !== JSON.stringify(before?.[field])
  );

// The names behind a list of ids, or how many there are until the names are here.
const listText = (t, field, value, names) => {
  const list = names[ID_LISTS[field]];
  if (!list) {
    return t('AI_AGENT.REVIEW.PICKED', { count: value.length }, value.length);
  }
  const nameFor = id => list[id] ?? t('AI_AGENT.REVIEW.GONE');
  if (field !== 'links') return value.map(nameFor).join(', ');
  return value
    .map(link =>
      t('AI_AGENT.REVIEW.LINK', {
        kind: t(`${POLICY}.LINK_KINDS.${link.kind.toUpperCase()}`),
        policy: nameFor(link.target),
      })
    )
    .join('\n');
};

// `names` holds the name of every item an id can point to, by list and then id.
export const valueText = (t, field, value, names = {}) => {
  if (isEmpty(value)) return t('AI_AGENT.REVIEW.NOTHING');
  if (field in NAMED_VALUES) {
    return t(`${NAMED_VALUES[field]}.${value.toUpperCase()}`);
  }
  if (field === 'category') {
    return t(`AI_AGENT.GUIDANCE.CATEGORIES.${value.toUpperCase()}.TITLE`);
  }
  if (value === 'all') return t('AI_AGENT.PROCEDURES.ALL_CHANNELS');
  if (typeof value === 'boolean') {
    return value ? t('AI_AGENT.REVIEW.ON') : t('AI_AGENT.REVIEW.OFF');
  }
  if (field in ID_LISTS) return listText(t, field, value, names);
  return Array.isArray(value) ? value.join(', ') : String(value);
};

// A procedure's steps as lines to read, each with how deep it sits.
export const stepLines = (t, steps, isInBranch = false) =>
  (steps ?? []).flatMap(step => {
    const isCondition = step.kind === 'condition';
    const text =
      step.text || t(`AI_AGENT.PROCEDURES.KINDS.${step.kind.toUpperCase()}`);
    const line = {
      id: step.id,
      isInBranch,
      text: isCondition ? t('AI_AGENT.REVIEW.IF', { condition: text }) : text,
    };
    if (!isCondition) return [line];
    const otherwise = stepLines(t, step.otherwise, true);
    return [
      line,
      ...stepLines(t, step.then, true),
      ...(otherwise.length
        ? [
            {
              id: `${step.id}-otherwise`,
              isInBranch,
              text: t('AI_AGENT.PROCEDURES.OTHERWISE'),
            },
            ...otherwise,
          ]
        : []),
    ];
  });
