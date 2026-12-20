import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { Db } from '../src/db.js';
import { parseSection } from '../src/train/schemas.js';
import { getSection, saveSection } from '../src/train/sections.js';
import { createTestTeam, freshDb } from './helpers.js';

const item = (over = {}) => ({ id: 'a', category: 'other', title: 'T', text: 'Do it.', enabled: true, ...over });

describe('guidance v2', () => {
  it('parses a v1 guidance item', () => {
    const r = parseSection('guidance', { items: [item()] });
    expect(r).toEqual({ ok: true, value: { items: [{ ...item(), when: '', weight: 'medium', priority: 0, labels: [], links: [], observation_ids: [], saved_reply_ids: [], raise_effort: false, review_tools: false }] } });
  });
  it('rejects a link to a missing policy', () => {
    expect(parseSection('guidance', { items: [item({ links: [{ kind: 'needs', target: 'zz' }] })] }))
      .toEqual({ ok: false, error: "A link points to a policy that isn't on this page." });
  });
  it('rejects a self link', () => {
    expect(parseSection('guidance', { items: [item({ links: [{ kind: 'overrides', target: 'a' }] })] }))
      .toEqual({ ok: false, error: "A policy can't link to itself." });
  });
  it('rejects a needs loop', () => {
    const r = parseSection('guidance', { items: [
      item({ id: 'a', links: [{ kind: 'needs', target: 'b' }] }),
      item({ id: 'b', links: [{ kind: 'needs', target: 'a' }] }),
    ] });
    expect(r).toEqual({ ok: false, error: '"Only when" links go in a circle, so none of those policies could apply.' });
  });
  it('rejects an overrides loop', () => {
    const r = parseSection('guidance', { items: [
      item({ id: 'a', links: [{ kind: 'overrides', target: 'b' }] }),
      item({ id: 'b', links: [{ kind: 'overrides', target: 'a' }] }),
    ] });
    expect(r).toEqual({ ok: false, error: '"Takes priority over" links go in a circle.' });
  });
  it('rejects never_with both ways', () => {
    const r = parseSection('guidance', { items: [
      item({ id: 'a', links: [{ kind: 'never_with', target: 'b' }] }),
      item({ id: 'b', links: [{ kind: 'never_with', target: 'a' }] }),
    ] });
    expect(r).toEqual({ ok: false, error: '"Never together with" links go both ways or in a circle. Keep one direction.' });
  });
  it('rejects a never_with loop through three policies', () => {
    const r = parseSection('guidance', { items: [
      item({ id: 'a', links: [{ kind: 'never_with', target: 'b' }] }),
      item({ id: 'b', links: [{ kind: 'never_with', target: 'c' }] }),
      item({ id: 'c', links: [{ kind: 'never_with', target: 'a' }] }),
    ] });
    expect(r).toEqual({ ok: false, error: '"Never together with" links go both ways or in a circle. Keep one direction.' });
  });
  it('rejects an also_apply loop', () => {
    const r = parseSection('guidance', { items: [
      item({ id: 'a', links: [{ kind: 'also_apply', target: 'b' }] }),
      item({ id: 'b', links: [{ kind: 'also_apply', target: 'a' }] }),
    ] });
    expect(r).toEqual({ ok: false, error: '"Also apply" links go in a circle.' });
  });
  it('rejects needs and never_with to the same policy', () => {
    const r = parseSection('guidance', { items: [
      item({ id: 'a', links: [{ kind: 'never_with', target: 'b' }, { kind: 'needs', target: 'b' }] }),
      item({ id: 'b' }),
    ] });
    expect(r).toEqual({ ok: false, error: 'A policy can\'t use "Only when" and "Never together with" on the same policy.' });
  });
  it('allows a policy that needs another to be excluded by it', () => {
    const r = parseSection('guidance', { items: [
      item({ id: 'a', links: [{ kind: 'needs', target: 'b' }] }),
      item({ id: 'b', links: [{ kind: 'never_with', target: 'a' }] }),
    ] });
    expect(r.ok).toBe(true);
  });
  it('rejects a bad label', () => {
    expect(parseSection('guidance', { items: [item({ labels: ['Has Space'] })] }).ok).toBe(false);
  });
  it('takes labels of 2 to 30 characters, the lengths the inbox accepts', () => {
    expect(parseSection('guidance', { items: [item({ labels: ['a'] })] }).ok).toBe(false);
    expect(parseSection('guidance', { items: [item({ labels: ['ab'] })] }).ok).toBe(true);
    expect(parseSection('guidance', { items: [item({ labels: ['a'.repeat(30)] })] }).ok).toBe(true);
    expect(parseSection('guidance', { items: [item({ labels: ['a'.repeat(31)] })] }).ok).toBe(false);
  });
});

describe('new sections', () => {
  it('parses observations, saved replies and glossary', () => {
    expect(parseSection('observations', { items: [{ id: 'o1', title: 'Damaged', condition: 'Item arrived broken', enabled: true }] }).ok).toBe(true);
    expect(parseSection('saved_replies', { items: [{ id: 'r1', text: 'Sorry about that.', observation_ids: ['o1'], enabled: true }] }).ok).toBe(true);
    expect(parseSection('glossary', { items: [{ id: 'g1', term: 'Pro plan', meaning: 'Our $49 plan', synonyms: ['pro'], enabled: true }] }).ok).toBe(true);
  });
  it('rejects jinja in saved replies', () => {
    expect(parseSection('saved_replies', { items: [{ id: 'r1', text: 'Hi {{ name }}', observation_ids: [], enabled: true }] }))
      .toEqual({ ok: false, error: "Saved replies can't use {{, {% or {#." });
  });
  it('rejects a jinja comment in saved replies', () => {
    expect(parseSection('saved_replies', { items: [{ id: 'r1', text: 'Use code {#SAVE10} today', observation_ids: [], enabled: true }] }))
      .toEqual({ ok: false, error: "Saved replies can't use {{, {% or {#." });
  });
  it('rejects duplicate ids', () => {
    const o = { id: 'o1', title: 'A', condition: 'B', enabled: true };
    expect(parseSection('observations', { items: [o, o] })).toEqual({ ok: false, error: 'Two observations share an id.' });
  });
});

describe('new sections in the database', () => {
  let db: Db;
  let teamId: number;
  beforeEach(async () => {
    db ??= await freshDb();
    await db.query('truncate agent.teams restart identity cascade');
    ({ teamId } = await createTestTeam(db));
  });
  afterAll(async () => {
    await db?.end();
  });

  it('saves and reads back a draft of each new section', async () => {
    const values = {
      observations: { items: [{ id: 'o1', title: 'Damaged', condition: 'Item arrived broken', enabled: true }] },
      saved_replies: { items: [{ id: 'r1', text: 'Sorry about that.', observation_ids: ['o1'], enabled: true }] },
      glossary: { items: [{ id: 'g1', term: 'Pro plan', meaning: 'Our $49 plan', synonyms: ['pro'], enabled: true }] },
    } as const;
    for (const section of ['observations', 'saved_replies', 'glossary'] as const) {
      const saved = await saveSection(db, teamId, section, values[section] as never, null);
      expect(saved).not.toBe('stale');
      const read = await getSection(db, teamId, 'draft', section);
      expect(read.value).toEqual(values[section]);
      expect(read.updatedAt).not.toBeNull();
    }
  });
});
