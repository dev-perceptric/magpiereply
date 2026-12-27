import { Hono, type Context } from 'hono';
import { z } from 'zod';
import type { AppsDeps } from '../apps.js';
import { getAccountState } from '../repo.js';
import {
  ConnectorBody,
  ConnectorError,
  createConnector,
  listConnectors,
  removeConnector,
  setConnectorEnabled,
  TestBody,
  testConnector,
  updateConnector,
} from './custom.js';
import { HUBSPOT_LOOKUPS } from './hubspot.js';
import { hubspotRecord, readPass, runLookup } from './index.js';

const Id = z.coerce.number().int().positive();
const EnabledBody = z.object({ enabled: z.boolean() }).strict();
const HubspotLookupsBody = z.object({ enabled: z.array(z.enum(HUBSPOT_LOOKUPS)) }).strict();
const HubspotTestBody = z.object({ lookup: z.enum(HUBSPOT_LOOKUPS), email: z.email('Enter the email of one of your customers.') }).strict();

// The brain runs a lookup here with the pass it got for this turn.
export function lookupRunRoutes(deps: AppsDeps): Hono {
  const app = new Hono();
  app.post('/run', async c => {
    const pass = readPass(deps, (c.req.header('authorization') ?? '').replace(/^Bearer /, ''));
    if (!pass) return c.json({ error: 'unauthorized' }, 401);
    const body = z.object({ tool: z.string().max(100), details: z.record(z.string(), z.unknown()).default({}) }).safeParse(await c.req.json().catch(() => null));
    if (!body.success) return c.json({ error: 'invalid request' }, 422);
    return c.json(await runLookup(deps, pass, body.data.tool, body.data.details));
  });
  return app;
}

// The Connectors page: a team's own APIs, and HubSpot's switches and test. Mounted under /accounts/:accountId.
export function connectorRoutes(deps: AppsDeps): Hono {
  const app = new Hono();

  const teamOf = async (c: Context): Promise<number | null> => {
    const accountId = Id.safeParse(c.req.param('accountId'));
    const state = accountId.success ? await getAccountState(deps.db, accountId.data) : null;
    return state?.teamId ?? null;
  };
  const read = async <T>(c: Context, schema: z.ZodType<T>): Promise<T> => {
    const parsed = schema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) throw new ConnectorError(parsed.error.issues[0]?.message ?? 'invalid request');
    return parsed.data;
  };

  app.onError((error, c) => {
    if (error instanceof ConnectorError) return c.json({ error: error.message }, 422);
    throw error;
  });

  app.get('/connectors', async c => {
    const teamId = await teamOf(c);
    return c.json({ connectors: teamId === null ? [] : await listConnectors(deps, teamId) });
  });

  app.post('/connectors', async c => {
    const teamId = await teamOf(c);
    if (teamId === null) return c.json({ error: 'not connected' }, 409);
    return c.json({ connector: await createConnector(deps, teamId, await read(c, ConnectorBody)) }, 201);
  });

  app.post('/connectors/test', async c => {
    const teamId = await teamOf(c);
    if (teamId === null) return c.json({ error: 'not connected' }, 409);
    const fields = await testConnector(deps, teamId, await read(c, TestBody));
    // A password or key in the answer stays off the screen; its name is enough to decide.
    return c.json({ fields: fields.map(field => ({ path: field.path, sample: field.sensitive ? '••••' : field.sample, sensitive: field.sensitive, matches_email: field.matchesEmail })) });
  });

  app.put('/connectors/:id', async c => {
    const teamId = await teamOf(c);
    const id = Id.safeParse(c.req.param('id'));
    const connector = teamId !== null && id.success ? await updateConnector(deps, teamId, id.data, await read(c, ConnectorBody)) : null;
    return connector ? c.json({ connector }) : c.json({ error: 'not found' }, 404);
  });

  app.patch('/connectors/:id', async c => {
    const teamId = await teamOf(c);
    const id = Id.safeParse(c.req.param('id'));
    const connector = teamId !== null && id.success ? await setConnectorEnabled(deps, teamId, id.data, (await read(c, EnabledBody)).enabled) : null;
    return connector ? c.json({ connector }) : c.json({ error: 'not found' }, 404);
  });

  app.delete('/connectors/:id', async c => {
    const teamId = await teamOf(c);
    const id = Id.safeParse(c.req.param('id'));
    if (teamId === null || !id.success || !(await removeConnector(deps, teamId, id.data))) return c.json({ error: 'not found' }, 404);
    return c.json({ status: 'removed' });
  });

  app.put('/apps/hubspot/lookups', async c => {
    const teamId = await teamOf(c);
    const { enabled } = await read(c, HubspotLookupsBody);
    const saved = await deps.db.query("update agent.connections set enabled_lookups = $2 where team_id = $1 and provider = 'hubspot'", [teamId, enabled]);
    return saved.rowCount ? c.json({ enabled }) : c.json({ error: 'not found' }, 404);
  });

  app.post('/apps/hubspot/test', async c => {
    const teamId = await teamOf(c);
    if (teamId === null) return c.json({ error: 'not connected' }, 409);
    const { lookup, email } = await read(c, HubspotTestBody);
    return c.json({ record: await hubspotRecord(deps, teamId, lookup, email) });
  });

  return app;
}
