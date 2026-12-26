import type { AiTrain } from '../drafting/types.js';
import type { Step } from '../train/types.js';
import { MAX } from './options.js';
import type { VoiceDraft } from './settings.js';

// Starts a phone agent from what the chat agent already knows. It's a copy: after this, each one is changed on its own.

type Know = Pick<AiTrain, 'agent' | 'guidance' | 'escalation' | 'procedures' | 'glossary'>;

const on = <T extends { enabled: boolean }>(items: T[]): T[] => items.filter(item => item.enabled);

// Keeps whole lines while they fit, so nothing stops in the middle of a sentence.
function fitting(lines: string[], max: number): string {
  return lines.reduce((text, line) => {
    const longer = text ? `${text}\n${line}` : line;
    return longer.length <= max ? longer : text;
  }, '');
}

// A caller hears one step at a time, so branches become indented lines under their question.
function stepLines(steps: Step[], indent = ''): string[] {
  return steps.flatMap((step, i) => {
    const number = `${indent}${i + 1}. `;
    if (step.kind === 'condition') {
      const branch = (label: string, own: Step[] | undefined) => (own?.length ? [`${indent}   ${label}:`, ...stepLines(own, `${indent}   `)] : []);
      return [`${number}Check: ${step.text}`, ...branch('If yes', step.then), ...branch('If no', step.otherwise)];
    }
    if (step.kind === 'hand_off') return [`${number}Take a message for the team.${step.text ? ` ${step.text}` : ''}`];
    if (step.kind === 'end') return [`${number}Finish there.${step.text ? ` ${step.text}` : ''}`];
    // Its lookups run through the account check on a call, which has steps of its own.
    return [`${number}${step.text}`];
  });
}

export function fromChat(draft: VoiceDraft, chat: Know): VoiceDraft {
  const policies = on(chat.guidance).map(item => `- ${item.title}: ${item.when ? `${item.when} → ` : ''}${item.text}`);
  const escalation = on(chat.escalation).map(item => `- ${item.text}`);
  const instructions = [
    chat.agent.company_summary,
    chat.agent.persona,
    ...(policies.length ? ['Policies:', ...policies] : []),
    ...(escalation.length ? ['Pass it to a person when:', ...escalation] : []),
  ].filter(Boolean);
  const procedures = on(chat.procedures)
    .map(item => ({
      id: item.id,
      name: item.title,
      when: item.when || item.title,
      steps: stepLines(item.steps).join('\n'),
      enabled: true,
    }))
    // One that's too long to fit whole would leave the caller halfway.
    .filter(item => item.steps && item.steps.length <= MAX.procedureSteps && /^[\w-]{4,40}$/.test(item.id))
    .slice(0, MAX.procedures);
  const words = [...new Set(on(chat.glossary).map(item => item.term))].filter(word => word.length <= MAX.word).slice(0, MAX.words);
  return { ...draft, instructions: fitting(instructions, MAX.instructions), procedures, words };
}
