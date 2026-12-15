import { newId } from './ids';

export const STEP_KINDS = [
  'instruction',
  'tool',
  'condition',
  'hand_off',
  'end',
];
export const PROVIDER_NAMES = {
  stripe: 'Stripe',
  linear: 'Linear',
  hubspot: 'HubSpot',
  shopify: 'Shopify',
};

export const blankStep = (kind = 'instruction') => ({
  id: newId(),
  kind,
  text: '',
});

// A step as the agent accepts it: only the fields its kind uses, branches only on an If step at the top level.
export function cleanStep(step, depth = 0) {
  const clean = { id: step.id, kind: step.kind, text: step.text };
  if (step.kind === 'tool' && step.tool) clean.tool = step.tool;
  if (step.kind === 'hand_off' && step.team) clean.team = step.team;
  if (step.kind === 'condition' && depth === 0) {
    clean.then = (step.then ?? []).map(child => cleanStep(child, 1));
    clean.otherwise = (step.otherwise ?? []).map(child => cleanStep(child, 1));
  }
  return clean;
}

export const cleanProcedure = procedure => ({
  id: procedure.id,
  title: procedure.title,
  when: procedure.when,
  steps: procedure.steps.map(step => cleanStep(step)),
  enabled: procedure.enabled,
  inbox_ids: procedure.inbox_ids,
});

export const newProcedure = title => ({
  id: newId(),
  title,
  when: '',
  steps: [blankStep()],
  // Off until the team turns it on, so a blank one never blocks a publish.
  enabled: false,
  inbox_ids: 'all',
});

// live, changed, not_published or off: the draft procedure compared with the live one of the same id.
export function procedureStatus(procedure, liveItems) {
  if (!procedure.enabled) return 'off';
  const live = (liveItems ?? []).find(item => item.id === procedure.id);
  if (!live) return 'not_published';
  const same =
    JSON.stringify(cleanProcedure(procedure)) ===
    JSON.stringify(cleanProcedure(live));
  return same ? 'live' : 'changed';
}
