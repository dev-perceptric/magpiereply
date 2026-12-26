import { describe, expect, it } from 'vitest';
import { fromChat } from '../src/voice/from-chat.js';
import { MAX } from '../src/voice/options.js';
import { newDraft, VoiceDraft } from '../src/voice/settings.js';

const blank = newDraft({ name: 'Riley', business: 'Acme', job: 'support' });
const policy = (over: object) => ({ id: 'p1', category: 'other', title: 'Refunds', when: '', text: 'Send refund requests to the team.', enabled: true, ...over });
const chat = (over: object = {}) =>
  ({ agent: { persona: 'Friendly and brief.', company_summary: 'Acme sells bikes.' }, guidance: [policy({})], escalation: [], procedures: [], glossary: [], ...over }) as unknown as Parameters<typeof fromChat>[1];

describe('a phone agent started from the chat agent', () => {
  it('knows the business, its policies and when to pass a call on', () => {
    const { instructions } = fromChat(blank, chat({ guidance: [policy({}), policy({ title: 'Old', enabled: false })], escalation: [{ id: 'e1', text: 'The caller is upset.', enabled: true }] }));
    expect(instructions).toBe('Acme sells bikes.\nFriendly and brief.\nPolicies:\n- Refunds: Send refund requests to the team.\nPass it to a person when:\n- The caller is upset.');
  });

  it('writes procedures out as steps, with both sides of a check', () => {
    const steps = [
      { id: 's1', kind: 'instruction', text: 'Ask for the order number.' },
      { id: 's2', kind: 'condition', text: 'The order has shipped.', then: [{ id: 's3', kind: 'instruction', text: 'Give the date.' }], otherwise: [{ id: 's4', kind: 'hand_off', text: '' }] },
    ];
    const draft = fromChat(blank, chat({ procedures: [{ id: 'proc1', title: 'Late order', when: 'An order is late', steps, enabled: true, inbox_ids: 'all' }] }));
    expect(draft.procedures).toEqual([
      {
        id: 'proc1',
        name: 'Late order',
        when: 'An order is late',
        enabled: true,
        steps: '1. Ask for the order number.\n2. Check: The order has shipped.\n   If yes:\n   1. Give the date.\n   If no:\n   1. Take a message for the team.',
      },
    ]);
  });

  it('stays a draft the editor accepts, however much there is', () => {
    const many = Array.from({ length: 60 }, (_, i) => i);
    const draft = fromChat(
      blank,
      chat({
        guidance: many.map(i => policy({ id: `p${i}`, text: 'x'.repeat(900) })),
        glossary: many.concat(many).map(i => ({ id: `g${i}`, term: `Term ${i}`, meaning: 'A thing.', enabled: true })),
        procedures: many.map(i => ({ id: `proc${i}`, title: 'Long', when: '', steps: [{ id: 's1', kind: 'instruction', text: 'Do it.' }], enabled: true, inbox_ids: 'all' })),
      }),
    );
    expect(draft.instructions.length).toBeLessThanOrEqual(MAX.instructions);
    expect(draft.instructions.endsWith('x'.repeat(900))).toBe(true);
    expect(draft.words).toHaveLength(MAX.words);
    expect(VoiceDraft.safeParse(draft).error).toBeUndefined();
  });
});
