import { Hono } from 'hono';
import { z } from 'zod';
import type { InternalDeps } from '../internal.js';
import { getAccountState } from '../repo.js';
import { parseSection } from './schemas.js';
import { publishTrain, saveSection, sectionPair, unpublishedSections, type SectionRow } from './sections.js';
import { SECTIONS, type SectionName } from './types.js';

export const STALE_MESSAGE = 'Someone else changed this. Reload to see their changes.';

const AccountId = z.coerce.number().int().positive();
const SaveBody = z.object({ value: z.unknown().refine(value => value !== undefined), updated_at: z.string().nullable() });

const isSection = (name: string): name is SectionName => (SECTIONS as readonly string[]).includes(name);
const rowJson = (row: SectionRow<SectionName>) => ({ value: row.value, updated_at: row.updatedAt });

// Mounted at /internal/accounts/:accountId/train, behind the internal key.
export function trainRoutes(deps: InternalDeps): Hono {
  const train = new Hono();

  // The team behind :accountId, or the answer to give when there is none.
  async function teamIdFor(accountParam: string): Promise<number | 'invalid' | 'missing'> {
    const accountId = AccountId.safeParse(accountParam);
    if (!accountId.success) return 'invalid';
    const state = await getAccountState(deps.db, accountId.data);
    return state ? state.teamId : 'missing';
  }

  async function pairJson(teamId: number, section: SectionName) {
    const pair = await sectionPair(deps.db, teamId, section);
    return { draft: rowJson(pair.draft), live: rowJson(pair.live), unpublished: pair.unpublished };
  }

  train.get('/', async c => {
    const teamId = await teamIdFor(c.req.param('accountId') ?? '');
    if (teamId === 'invalid') return c.json({ error: 'invalid account' }, 422);
    if (teamId === 'missing') return c.json({ error: 'not found' }, 404);
    return c.json({ unpublished: await unpublishedSections(deps.db, teamId) });
  });

  train.post('/publish', async c => {
    const teamId = await teamIdFor(c.req.param('accountId') ?? '');
    if (teamId === 'invalid') return c.json({ error: 'invalid account' }, 422);
    if (teamId === 'missing') return c.json({ error: 'not found' }, 404);
    return c.json({ published: await publishTrain(deps.db, teamId), unpublished: [] });
  });

  train.get('/:section', async c => {
    const section = c.req.param('section');
    if (!isSection(section)) return c.json({ error: 'Unknown section.' }, 404);
    const teamId = await teamIdFor(c.req.param('accountId') ?? '');
    if (teamId === 'invalid') return c.json({ error: 'invalid account' }, 422);
    if (teamId === 'missing') return c.json({ error: 'not found' }, 404);
    return c.json(await pairJson(teamId, section));
  });

  train.put('/:section', async c => {
    const section = c.req.param('section');
    if (!isSection(section)) return c.json({ error: 'Unknown section.' }, 404);
    const teamId = await teamIdFor(c.req.param('accountId') ?? '');
    if (teamId === 'invalid') return c.json({ error: 'invalid account' }, 422);
    if (teamId === 'missing') return c.json({ error: 'not found' }, 404);
    const body = SaveBody.safeParse(await c.req.json().catch(() => null));
    if (!body.success) return c.json({ error: 'invalid request' }, 422);
    const parsed = parseSection(section, body.data.value);
    if (!parsed.ok) return c.json({ error: parsed.error }, 422);
    const saved = await saveSection(deps.db, teamId, section, parsed.value as never, body.data.updated_at);
    if (saved === 'stale') return c.json({ error: STALE_MESSAGE }, 409);
    return c.json(await pairJson(teamId, section));
  });

  return train;
}
