import { channelRules, ChannelRulesBody, saveChannelRules } from './channel-rules.js';
import { actionCardRoutes } from './actions/card-routes.js';
import type { AppClient } from './chatwoot.js';
import { autoSetupRoutes } from './auto-setup/routes.js';
import { timingSafeEqual } from 'node:crypto';
import { Hono } from 'hono';
import { z } from 'zod';
import { decrypt, encrypt, hashHookId, newHookId } from './crypto.js';
import type { Db } from './db.js';
import {
  findTeam,
  getAccountState,
  inboxMode,
  listInboxes,
  setAccountSettings,
  setInboxMode,
  setPanelKeyHash,
  upsertTeam,
} from './repo.js';
import { evalCases, listEvalRuns, startReplay } from './jobs/replay.js';
import { autoGate, getFlag, listRuns, monthSpend, planBudget, runSteps, setCaps, setMonthlyCap, setPlan, summaryFor, type TeamPlan } from './trust.js';
import { answerRoutes } from './answers/routes.js';
import { accessFor, AppError, connectionsForTurn, IMPORT_PROVIDER, importAppName, disconnect, isKeyProvider, isProvider, listConnections, startConnect, takesAddress, type AppsDeps } from './apps.js';
import { connectKeyApp } from './lookups/key-apps.js';
import { BAD_SHOP_MESSAGE, startShopifyConnect } from './shopify-auth.js';
import type { BrainClient } from './brain.js';
import { lookupsForTurn } from './lookups/index.js';
import { connectorRoutes } from './lookups/routes.js';
import { IMPORT_CHOOSERS } from './imports/index.js';
import { MAX_CHOICES, SignInLostError, type ImportChooser } from './imports/types.js';
import { normalizeZendeskUrl } from './imports/zendesk.js';
import type { ReaderClient } from './reader.js';
import { listPortals, snippetBodies } from './content.js';
import type { VoiceDeps } from './voice/publisher.js';
import { voiceRoutes } from './voice/routes.js';
import { contentRoutes, portalJson, questionRoutes, sourceJson, trainRoutes } from './train/routes.js';
import { overviewFor } from './overview.js';
import { sessionRoutes } from './sessions.js';
import { draftingRoutes } from './drafting/routes.js';
import { spendRoutes } from './spend.js';
import { staffRoutes } from './staff.js';
import { chatHelperRoutes } from './chat-helpers.js';
import { reportRoutes } from './report.js';
import { shopifyPrivacyRoutes } from './shopify-privacy.js';
import { deploySummaryFor, setupFor } from './setup.js';
import { isUseKind, itemStats, STATS_DAYS } from './uses.js';
import { PREVIEW_LIMIT_MESSAGE, PreviewUnavailable, reservePreview, runPreview } from './preview.js';
import {
  addFile,
  addImport,
  addWebsite,
  countSources,
  isImportKind,
  IMPORT_KINDS,
  listSources,
  markReading,
  MAX_FILE_BYTES,
  MAX_FILES,
  MAX_WEBSITES,
  removeSource,
  setImportSettings,
  type ImportKind,
  type ImportSettings,
  type KnowledgeSource,
} from './sources.js';

// The app's side door into the agent: MagpieReply's Settings → AI agent page turns the agent on and off through
// these routes. Only the app calls them, on the servers' private network, with the shared INTERNAL_API_KEY.

export interface InternalDeps {
  db: Db;
  encryptionKey: string;
  internalApiKey: string;
  // This service's public address, for the webhook and panel URLs it hands back.
  publicUrl: string;
  // Queue a read of a website or file, and a fresh sync of a team's knowledge to the brain.
  // kind picks the read queue: imports have their own.
  enqueueRead: (sourceId: number, kind: string) => Promise<void>;
  enqueueSync: (teamId: number) => Promise<void>;
  enqueueReplay: (evalRunId: number) => Promise<void>;
  enqueueQuestions: (evalRunId: number) => Promise<void>;
  // Ask AI, Draft with AI, setups and answer searches run as jobs; without these, their routes answer 503.
  enqueueDraft?: (setId: number) => Promise<void>;
  enqueueSetup?: (setupId: number) => Promise<void>;
  enqueueAnswers?: (runId: number) => Promise<void>;
  // Tells the team's phone agents to pick up new answers. Missing on a server without voice.
  refreshVoice?: (teamId: number) => Promise<void>;
  // Voice notes can be written out, so channels may turn that on.
  canTranscribe?: boolean;
  // The team's apps (Stripe, Linear, HubSpot, Shopify); left out where they aren't needed.
  apps?: Omit<AppsDeps, 'db' | 'encryptionKey'>;
  // For the AI Agent tab's try-outs; without it, previews answer 503.
  brain?: BrainClient;
  // Reads from the app as the team's bot, for the "What Magpie sees" preview; without it, that preview answers 503.
  appClientFor?: (botToken: string) => AppClient;
  // Page and space pickers for imports; tests swap them. Defaults to IMPORT_CHOOSERS.
  choosers?: Partial<Record<ImportKind, ImportChooser>>;
  // Phone calls; without it, the voice pages say voice isn't set up.
  voice?: VoiceDeps;
}

// What a file can be: the formats Docling reads, plus plain text and Markdown.
const FILE_TYPES: Record<string, string> = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  html: 'text/html',
  htm: 'text/html',
  md: 'text/markdown',
  txt: 'text/plain',
};

const ShopifyConnectBody = z.object({ shop: z.string().max(255) });
const KeyConnectBody = z.object({ api_key: z.string().trim().min(1).max(500).regex(/^[\x21-\x7e]+$/) }).strict();

const WebsiteBody = z.object({
  url: z
    .string()
    .trim()
    .max(2000)
    .refine(value => URL.canParse(value) && ['http:', 'https:'].includes(new URL(value).protocol), 'must start with http or https'),
  // An AI app adds a website switched off (app/controllers/internal/mcp/websites_controller.rb).
  use_for_magpie: z.boolean().default(true),
});

const ImportSettingsBody = z.object({
  pageIds: z.array(z.string().min(1).max(200)).max(MAX_CHOICES).optional(),
  spaceKeys: z.array(z.string().min(1).max(200)).max(MAX_CHOICES).optional(),
});
const ImportBody = z.object({
  kind: z.enum(IMPORT_KINDS),
  url: z.string().trim().max(2000).optional(),
  settings: ImportSettingsBody.optional(),
});

const BAD_ZENDESK_URL = 'Enter your help center address, like https://help.example.com';
const nameOf = (kind: ImportKind): string => (kind === 'zendesk' ? 'Zendesk' : importAppName(kind));
const signInFirst = (kind: ImportKind): string => `Sign in to ${nameOf(kind)} first.`;
// What the team has to pick before an import can read: Notion pages, Confluence spaces.
// What each import keeps from the team's picks: Notion its pages, Confluence its spaces. Other keys are dropped, and
// the rest have nothing to pick (null).
function settingsFor(kind: ImportKind, picks: { pageIds?: string[]; spaceKeys?: string[] }): { settings: ImportSettings } | { error: string } | null {
  if (kind === 'notion') return picks.pageIds?.length ? { settings: { pageIds: picks.pageIds } } : { error: 'Pick at least one page.' };
  if (kind === 'confluence') return picks.spaceKeys?.length ? { settings: { spaceKeys: picks.spaceKeys } } : { error: 'Pick at least one space.' };
  return null;
}
// Choosers never call the reader; this stands in where the internal routes have none.
const NO_READER: ReaderClient = {
  readWebsite: async () => Promise.reject(new Error('The reader is not available here.')),
  readFile: async () => Promise.reject(new Error('The reader is not available here.')),
  htmlToMarkdown: async () => Promise.reject(new Error('The reader is not available here.')),
};

const AccountId = z.coerce.number().int().positive();
const PlanTime = z.iso.datetime({ offset: true }).nullable().default(null);
const PlanBody = z.object({
  ai_budget_usd: z.number().min(0).max(1_000_000).nullable(),
  staff_uses: z.number().int().min(0).nullable(),
  voice: z.boolean().default(false),
  calls_limited_from: PlanTime,
  calls_limited_until: PlanTime,
});
const toPlan = (body: z.infer<typeof PlanBody>): TeamPlan => ({
  budgetUsd: body.ai_budget_usd,
  staffUses: body.staff_uses,
  voice: body.voice,
  callsLimitedFrom: body.calls_limited_from,
  callsLimitedUntil: body.calls_limited_until,
});
const ConnectBody = z.object({
  name: z.string().trim().min(1).max(200),
  bot_id: z.number().int().positive(),
  bot_token: z.string().min(1),
  bot_secret: z.string().min(1),
  plan: PlanBody.optional(),
});
const SettingsBody = z.object({
  mode: z.enum(['off', 'draft', 'auto']),
  inbox_ids: z.array(z.number().int().positive()).max(500),
});

const MAX_PREVIEW_MESSAGES = 20;
const MAX_PREVIEW_MESSAGE = 4000;
const PreviewBody = z.object({
  messages: z
    .array(z.object({ role: z.enum(['customer', 'magpie']), content: z.string().trim().min(1).max(MAX_PREVIEW_MESSAGE) }))
    .min(1)
    .max(MAX_PREVIEW_MESSAGES),
  customer: z.object({ email: z.string().email().max(320).optional(), verified: z.boolean() }),
  use_draft: z.boolean(),
  contact_id: z.number().int().positive().nullable().optional(),
  channel: z.enum(['chat', 'email']).default('chat'),
});

const InboxBody = ChannelRulesBody.extend({ mode: z.enum(['off', 'draft', 'auto']).optional() }).refine(
  body => Object.values(body).some(value => value !== undefined),
  { message: 'Pick what to change.' },
);

async function accountJson(db: Db, canTranscribe: boolean, state: { teamId: number; mode: string; inboxIds: number[] }) {
  return {
    connected: true,
    reads_voice_notes: canTranscribe,
    mode: state.mode,
    inbox_ids: state.inboxIds,
    inboxes: await listInboxes(db, state.teamId),
  };
}

const CapBody = z.object({ monthly_cap_usd: z.number().min(0).max(100_000) });
const CapsBody = CapBody.extend({ conversation_cap_usd: z.number().min(0.01).max(1000).nullable() });

function sameKey(given: string, expected: string): boolean {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function createInternalRoutes(deps: InternalDeps): Hono {
  const internal = new Hono();

  internal.use('*', async (c, next) => {
    if (!sameKey(c.req.header('authorization') ?? '', `Bearer ${deps.internalApiKey}`)) return c.json({ error: 'unauthorized' }, 401);
    await next();
  });

  internal.get('/accounts/:accountId', async c => {
    const accountId = AccountId.safeParse(c.req.param('accountId'));
    if (!accountId.success) return c.json({ error: 'invalid account' }, 422);
    const state = await getAccountState(deps.db, accountId.data);
    if (!state) return c.json({ connected: false, mode: 'off', inbox_ids: [], inboxes: [] });
    return c.json(await accountJson(deps.db, Boolean(deps.canTranscribe), state));
  });

  // Stores the account's agent bot and gives back fresh webhook and panel addresses for the app to save.
  // Connecting again replaces both, so a leaked address stops working once the app reconnects.
  internal.post('/accounts/:accountId/connect', async c => {
    const accountId = AccountId.safeParse(c.req.param('accountId'));
    const body = ConnectBody.safeParse(await c.req.json().catch(() => null));
    if (!accountId.success || !body.success) return c.json({ error: 'invalid request' }, 422);

    const hookId = newHookId();
    const panelKey = newHookId();
    const teamId = await upsertTeam(deps.db, {
      accountId: accountId.data,
      name: body.data.name,
      hookIdHash: hashHookId(hookId),
      botId: body.data.bot_id,
      botTokenEnc: encrypt(body.data.bot_token, deps.encryptionKey),
      botSecretEnc: encrypt(body.data.bot_secret, deps.encryptionKey),
    });
    await setPanelKeyHash(deps.db, accountId.data, hashHookId(panelKey));
    if (body.data.plan) await setPlan(deps.db, teamId, toPlan(body.data.plan));
    return c.json({
      team_id: teamId,
      hook_url: new URL(`/hooks/magpie/${hookId}`, deps.publicUrl).toString(),
      panel_url: new URL(`/panel/${panelKey}`, deps.publicUrl).toString(),
    });
  });

  internal.put('/accounts/:accountId', async c => {
    const accountId = AccountId.safeParse(c.req.param('accountId'));
    const body = SettingsBody.safeParse(await c.req.json().catch(() => null));
    if (!accountId.success || !body.success) return c.json({ error: 'invalid request' }, 422);
    const state = await getAccountState(deps.db, accountId.data);
    if (!state) return c.json({ error: 'not connected' }, 409);
    if (body.data.mode === 'auto' && state.mode !== 'auto') {
      const gate = await autoGate(deps.db, state.teamId);
      if (!gate.allowed) return c.json({ error: gate.reason }, 422);
    }
    await setAccountSettings(deps.db, state.teamId, { mode: body.data.mode, inboxIds: body.data.inbox_ids });
    const updated = await getAccountState(deps.db, accountId.data);
    return c.json(await accountJson(deps.db, Boolean(deps.canTranscribe), updated!));
  });

  // One channel's mode: Off, Draft or Auto. Auto stays behind the same replay-test gate as the whole account.
  internal.put('/accounts/:accountId/inboxes/:inboxId', async c => {
    const accountId = AccountId.safeParse(c.req.param('accountId'));
    const inboxId = AccountId.safeParse(c.req.param('inboxId'));
    const body = InboxBody.safeParse(await c.req.json().catch(() => null));
    if (!accountId.success || !inboxId.success) return c.json({ error: 'invalid request' }, 422);
    if (!body.success) return c.json({ error: body.error.issues[0]?.message ?? 'invalid request' }, 422);
    const state = await getAccountState(deps.db, accountId.data);
    if (!state) return c.json({ error: 'not connected' }, 409);
    if (body.data.mode === 'auto' && (await inboxMode(deps.db, state.teamId, inboxId.data)) !== 'auto') {
      const gate = await autoGate(deps.db, state.teamId);
      if (!gate.allowed) return c.json({ error: gate.reason }, 422);
    }
    const { mode, ...rules } = body.data;
    if (mode !== undefined) await setInboxMode(deps.db, state.teamId, inboxId.data, mode);
    await saveChannelRules(deps.db, state.teamId, inboxId.data, rules);
    return c.json({
      inbox_id: inboxId.data,
      mode: await inboxMode(deps.db, state.teamId, inboxId.data),
      ...(await channelRules(deps.db, state.teamId, inboxId.data)),
    });
  });

  internal.post('/accounts/:accountId/preview', async c => {
    const accountId = AccountId.safeParse(c.req.param('accountId'));
    const body = PreviewBody.safeParse(await c.req.json().catch(() => null));
    if (!accountId.success || !body.success) return c.json({ error: 'invalid request' }, 422);
    if (!deps.brain || !deps.appClientFor) return c.json({ error: 'Magpie is not set up on this server.' }, 503);
    const state = await getAccountState(deps.db, accountId.data);
    if (!state) return c.json({ error: 'not connected' }, 409);
    const team = await findTeam(deps.db, state.teamId);
    if (team && (await monthSpend(deps.db, team.id)) >= team.monthlyCapUsd) {
      return c.json({ error: `Magpie reached this month's spending limit of $${team.monthlyCapUsd}. Raise the limit to keep trying it out.` }, 429);
    }
    const usageId = await reservePreview(deps.db, state.teamId);
    if (usageId === null) return c.json({ error: PREVIEW_LIMIT_MESSAGE }, 429);
    const connections = deps.apps ? await connectionsForTurn(appsDeps(), state.teamId) : [];
    const lookups = deps.apps ? await lookupsForTurn(appsDeps(), state.teamId, body.data.customer) : undefined;
    const app = deps.appClientFor(decrypt(team!.botTokenEnc, deps.encryptionKey));
    try {
      return c.json(
        await runPreview(deps.db, deps.brain, app, state.teamId, usageId, {
          messages: body.data.messages,
          customer: body.data.customer,
          useDraft: body.data.use_draft,
          connections,
          lookups,
          accountId: accountId.data,
          contactId: body.data.contact_id ?? null,
          channel: body.data.channel,
        }),
      );
    } catch (error) {
      if (error instanceof PreviewUnavailable) return c.json({ error: 'Magpie could not read your teams. Try again in a minute.' }, 503);
      throw error;
    }
  });

  internal.get('/accounts/:accountId/overview', async c => {
    const accountId = AccountId.safeParse(c.req.param('accountId'));
    if (!accountId.success) return c.json({ error: 'invalid account' }, 422);
    const state = await getAccountState(deps.db, accountId.data);
    if (!state) return c.json({ error: 'not connected' }, 409);
    return c.json(await overviewFor(deps.db, state.teamId));
  });

  internal.get('/accounts/:accountId/setup', async c => {
    const accountId = AccountId.safeParse(c.req.param('accountId'));
    if (!accountId.success) return c.json({ error: 'invalid account' }, 422);
    const state = await getAccountState(deps.db, accountId.data);
    if (!state) return c.json({ error: 'not found' }, 404);
    return c.json({ steps: await setupFor(deps.db, state.teamId) });
  });

  internal.get('/accounts/:accountId/deploy', async c => {
    const accountId = AccountId.safeParse(c.req.param('accountId'));
    if (!accountId.success) return c.json({ error: 'invalid account' }, 422);
    const state = await getAccountState(deps.db, accountId.data);
    if (!state) return c.json({ error: 'not found' }, 404);
    return c.json(await deploySummaryFor(deps.db, state.teamId));
  });

  internal.get('/accounts/:accountId/stats/:kind', async c => {
    const accountId = AccountId.safeParse(c.req.param('accountId'));
    const kind = c.req.param('kind');
    if (!accountId.success || !isUseKind(kind)) return c.json({ error: 'invalid request' }, 422);
    const state = await getAccountState(deps.db, accountId.data);
    if (!state) return c.json({ error: 'not connected' }, 409);
    return c.json({ items: await itemStats(deps.db, state.teamId, kind), days: STATS_DAYS });
  });

  const appsDeps = (): AppsDeps => ({ db: deps.db, encryptionKey: deps.encryptionKey, ...deps.apps! });

  internal.get('/accounts/:accountId/apps', async c => {
    const accountId = AccountId.safeParse(c.req.param('accountId'));
    if (!accountId.success || !deps.apps) return c.json({ error: 'invalid request' }, 422);
    const state = await getAccountState(deps.db, accountId.data);
    if (!state) return c.json({ apps: [] });
    return c.json({ apps: await listConnections(appsDeps(), state.teamId) });
  });

  // Gives back the app's own sign-in page, where an admin approves MagpieReply. Shopify needs the store's address.
  internal.post('/accounts/:accountId/apps/:provider/connect', async c => {
    const accountId = AccountId.safeParse(c.req.param('accountId'));
    const provider = c.req.param('provider');
    if (!accountId.success || !isProvider(provider) || !deps.apps) return c.json({ error: 'invalid request' }, 422);
    const state = await getAccountState(deps.db, accountId.data);
    if (!state) return c.json({ error: 'not connected' }, 409);
    try {
      if (provider === 'shopify') {
        const body = ShopifyConnectBody.safeParse(await c.req.json().catch(() => null));
        if (!body.success) return c.json({ error: BAD_SHOP_MESSAGE }, 422);
        return c.json({ authorize_url: await startShopifyConnect(appsDeps(), state.teamId, body.data.shop) });
      }
      if (isKeyProvider(provider)) {
        const body = KeyConnectBody.safeParse(await c.req.json().catch(() => null));
        if (!body.success) return c.json({ error: takesAddress(provider) ? 'Fill in the address.' : 'Paste the key.' }, 422);
        await connectKeyApp(appsDeps(), state.teamId, provider, body.data.api_key);
        return c.json({ status: 'connected' });
      }
      return c.json({ authorize_url: await startConnect(appsDeps(), state.teamId, provider) });
    } catch (error) {
      if (error instanceof AppError) return c.json({ error: error.message }, 422);
      throw error;
    }
  });

  internal.delete('/accounts/:accountId/apps/:provider', async c => {
    const accountId = AccountId.safeParse(c.req.param('accountId'));
    const provider = c.req.param('provider');
    if (!accountId.success || !isProvider(provider) || !deps.apps) return c.json({ error: 'invalid request' }, 422);
    const state = await getAccountState(deps.db, accountId.data);
    try {
      if (!state || !(await disconnect(appsDeps(), state.teamId, provider))) return c.json({ error: 'not found' }, 404);
    } catch (error) {
      if (error instanceof AppError) return c.json({ error: error.message }, 502);
      throw error;
    }
    return c.json({ status: 'disconnected' });
  });

  // Usage this month, how Magpie did in the last 30 days, and whether Auto is open to this team.
  internal.get('/accounts/:accountId/summary', async c => {
    const accountId = AccountId.safeParse(c.req.param('accountId'));
    if (!accountId.success) return c.json({ error: 'invalid account' }, 422);
    const state = await getAccountState(deps.db, accountId.data);
    if (!state) return c.json({ error: 'not connected' }, 409);
    const team = (await findTeam(deps.db, state.teamId))!;
    const summary = await summaryFor(deps.db, team.id, team.monthlyCapUsd);
    const gate = await autoGate(deps.db, team.id);
    const [latestTest] = await listEvalRuns(deps.db, team.id);
    return c.json({
      month: { cost_usd: summary.month.costUsd, cap_usd: summary.month.capUsd, cap_reached: summary.month.capReached },
      last_30_days: summary.last30Days,
      auto: {
        allowed: gate.allowed || state.mode === 'auto',
        reason: state.mode === 'auto' ? null : gate.reason,
        paused: (await getFlag(deps.db, 'auto_paused')) || (await getFlag(deps.db, 'all_paused')),
      },
      latest_test: latestTest ?? null,
    });
  });

  // What the account's paid plan includes. The app sends it whenever the plan changes.
  internal.put('/accounts/:accountId/plan', async c => {
    const accountId = AccountId.safeParse(c.req.param('accountId'));
    const body = PlanBody.safeParse(await c.req.json().catch(() => null));
    if (!accountId.success || !body.success) return c.json({ error: 'invalid request' }, 422);
    const state = await getAccountState(deps.db, accountId.data);
    if (!state) return c.json({ error: 'not connected' }, 409);
    await setPlan(deps.db, state.teamId, toPlan(body.data));
    return c.json(body.data);
  });

  // The team may lower its monthly limit, never above what its plan covers.
  const refuseOverPlan = async (teamId: number, capUsd: number): Promise<string | null> => {
    const budget = await planBudget(deps.db, teamId);
    if (budget === null || capUsd <= budget) return null;
    return `Your plan covers up to $${budget} of AI work a month, so pick that or less. For more, move to a bigger plan in Billing.`;
  };

  // Old alias of PUT /caps: sets only the monthly cap and leaves the conversation cap alone.
  internal.put('/accounts/:accountId/cap', async c => {
    const accountId = AccountId.safeParse(c.req.param('accountId'));
    const body = CapBody.safeParse(await c.req.json().catch(() => null));
    if (!accountId.success || !body.success) return c.json({ error: 'invalid request' }, 422);
    const state = await getAccountState(deps.db, accountId.data);
    if (!state) return c.json({ error: 'not connected' }, 409);
    const refusal = await refuseOverPlan(state.teamId, body.data.monthly_cap_usd);
    if (refusal) return c.json({ error: refusal }, 422);
    await setMonthlyCap(deps.db, state.teamId, body.data.monthly_cap_usd);
    return c.json({ monthly_cap_usd: body.data.monthly_cap_usd });
  });

  internal.put('/accounts/:accountId/caps', async c => {
    const accountId = AccountId.safeParse(c.req.param('accountId'));
    const body = CapsBody.safeParse(await c.req.json().catch(() => null));
    if (!accountId.success || !body.success) return c.json({ error: 'invalid request' }, 422);
    const state = await getAccountState(deps.db, accountId.data);
    if (!state) return c.json({ error: 'not connected' }, 409);
    const refusal = await refuseOverPlan(state.teamId, body.data.monthly_cap_usd);
    if (refusal) return c.json({ error: refusal }, 422);
    await setCaps(deps.db, state.teamId, { monthlyCapUsd: body.data.monthly_cap_usd, conversationCapUsd: body.data.conversation_cap_usd });
    // Money goes out as text with 2 decimals, like Spend's caps.
    const conversationCap = body.data.conversation_cap_usd;
    return c.json({
      monthly_cap_usd: body.data.monthly_cap_usd.toFixed(2),
      conversation_cap_usd: conversationCap === null ? null : conversationCap.toFixed(2),
    });
  });

  internal.get('/accounts/:accountId/runs', async c => {
    const accountId = AccountId.safeParse(c.req.param('accountId'));
    const before = c.req.query('before');
    const beforeId = before === undefined ? undefined : AccountId.safeParse(before);
    if (!accountId.success || (beforeId && !beforeId.success)) return c.json({ error: 'invalid request' }, 422);
    const state = await getAccountState(deps.db, accountId.data);
    if (!state) return c.json({ runs: [] });
    return c.json({ runs: await listRuns(deps.db, state.teamId, beforeId?.data) });
  });

  internal.get('/accounts/:accountId/runs/:runId', async c => {
    const accountId = AccountId.safeParse(c.req.param('accountId'));
    const runId = AccountId.safeParse(c.req.param('runId'));
    if (!accountId.success || !runId.success) return c.json({ error: 'invalid request' }, 422);
    const state = await getAccountState(deps.db, accountId.data);
    const found = state ? await runSteps(deps.db, state.teamId, runId.data) : null;
    if (!found) return c.json({ error: 'not found' }, 404);
    return c.json(found);
  });

  internal.get('/accounts/:accountId/tests', async c => {
    const accountId = AccountId.safeParse(c.req.param('accountId'));
    if (!accountId.success) return c.json({ error: 'invalid account' }, 422);
    const state = await getAccountState(deps.db, accountId.data);
    return c.json({ tests: state ? await listEvalRuns(deps.db, state.teamId) : [] });
  });

  internal.post('/accounts/:accountId/tests', async c => {
    const accountId = AccountId.safeParse(c.req.param('accountId'));
    if (!accountId.success) return c.json({ error: 'invalid account' }, 422);
    const state = await getAccountState(deps.db, accountId.data);
    if (!state) return c.json({ error: 'not connected' }, 409);
    const [latest] = await listEvalRuns(deps.db, state.teamId);
    if (latest?.status === 'running') return c.json({ error: 'A replay test is already running.' }, 422);
    const evalRunId = await startReplay(deps.db, state.teamId);
    await deps.enqueueReplay(evalRunId);
    return c.json({ id: evalRunId, status: 'running' }, 201);
  });

  internal.get('/accounts/:accountId/tests/:testId', async c => {
    const accountId = AccountId.safeParse(c.req.param('accountId'));
    const testId = AccountId.safeParse(c.req.param('testId'));
    if (!accountId.success || !testId.success) return c.json({ error: 'invalid request' }, 422);
    const state = await getAccountState(deps.db, accountId.data);
    if (!state) return c.json({ error: 'not found' }, 404);
    return c.json({ cases: await evalCases(deps.db, state.teamId, testId.data) });
  });

  async function createImport(teamId: number, json: object): Promise<{ source: KnowledgeSource } | { error: string }> {
    const body = ImportBody.safeParse(json);
    if (!body.success) return { error: 'Choose what to import.' };
    const { kind } = body.data;
    const settings = body.data.settings ?? {};
    let url: string | undefined;
    if (kind === 'zendesk') {
      const normalized = normalizeZendeskUrl(body.data.url ?? '');
      if (!normalized) return { error: BAD_ZENDESK_URL };
      url = normalized;
    } else if (!deps.apps || !(await accessFor(appsDeps(), teamId, IMPORT_PROVIDER[kind]))) {
      return { error: signInFirst(kind) };
    }
    const kept = settingsFor(kind, settings);
    if (kept && 'error' in kept) return kept;
    const source = await addImport(deps.db, teamId, kind, { url, settings: kept?.settings ?? {} });
    return source ? { source } : { error: `${nameOf(kind)} is already imported.` };
  }

  internal.get('/accounts/:accountId/sources', async c => {
    const accountId = AccountId.safeParse(c.req.param('accountId'));
    if (!accountId.success) return c.json({ error: 'invalid account' }, 422);
    const state = await getAccountState(deps.db, accountId.data);
    if (!state) return c.json({ sources: [], portals: [] });
    const bodies = await snippetBodies(deps.db, state.teamId);
    const sources = (await listSources(deps.db, state.teamId)).map(source => (source.kind === 'snippet' ? { ...sourceJson(source), body: bodies.get(source.id) ?? '' } : sourceJson(source)));
    return c.json({ sources, portals: (await listPortals(deps.db, state.teamId)).map(portalJson) });
  });

  // A website (JSON with a url) or a file (multipart with a file).
  internal.post('/accounts/:accountId/sources', async c => {
    const accountId = AccountId.safeParse(c.req.param('accountId'));
    if (!accountId.success) return c.json({ error: 'invalid account' }, 422);
    const state = await getAccountState(deps.db, accountId.data);
    if (!state) return c.json({ error: 'not connected' }, 409);

    let source: KnowledgeSource | null;
    if ((c.req.header('content-type') ?? '').startsWith('multipart/form-data')) {
      const form = await c.req.parseBody().catch(() => null);
      const file = form?.file;
      if (!(file instanceof File)) return c.json({ error: 'Choose a file.' }, 422);
      const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
      if (!FILE_TYPES[extension]) return c.json({ error: 'Use a PDF, Word, PowerPoint, Excel, HTML, Markdown or text file.' }, 422);
      if (file.size > MAX_FILE_BYTES) return c.json({ error: 'Files can be up to 20 MB.' }, 422);
      if ((await countSources(deps.db, state.teamId, 'file')) >= MAX_FILES) return c.json({ error: `Up to ${MAX_FILES} files.` }, 422);
      source = await addFile(deps.db, state.teamId, {
        name: file.name.slice(0, 255),
        type: FILE_TYPES[extension]!,
        data: Buffer.from(await file.arrayBuffer()),
      });
    } else {
      const json: unknown = await c.req.json().catch(() => null);
      if (typeof json === 'object' && json !== null && 'kind' in json) {
        const made = await createImport(state.teamId, json);
        if ('error' in made) return c.json({ error: made.error }, 422);
        await deps.enqueueRead(made.source.id, made.source.kind);
        return c.json({ source: sourceJson(made.source) }, 201);
      }
      const body = WebsiteBody.safeParse(json);
      if (!body.success) return c.json({ error: 'Enter a website address that starts with https://' }, 422);
      if ((await countSources(deps.db, state.teamId, 'website')) >= MAX_WEBSITES) {
        return c.json({ error: `Up to ${MAX_WEBSITES} websites.` }, 422);
      }
      source = await addWebsite(deps.db, state.teamId, new URL(body.data.url).toString(), body.data.use_for_magpie);
      if (!source) return c.json({ error: 'That website is already added.' }, 422);
    }
    await deps.enqueueRead(source.id, source.kind);
    return c.json({ source: sourceJson(source) }, 201);
  });

  // The pages or spaces a signed-in import can read, for the picker.
  internal.get('/accounts/:accountId/imports/:kind/choices', async c => {
    const accountId = AccountId.safeParse(c.req.param('accountId'));
    const kind = c.req.param('kind');
    if (!accountId.success) return c.json({ error: 'invalid account' }, 422);
    const chooser = isImportKind(kind) ? (deps.choosers ?? IMPORT_CHOOSERS)[kind] : undefined;
    if (!isImportKind(kind) || !chooser || kind === 'zendesk') return c.json({ error: 'not found' }, 404);
    const state = await getAccountState(deps.db, accountId.data);
    if (!state) return c.json({ error: 'not found' }, 404);
    if (!deps.apps) return c.json({ error: 'Apps are not available.' }, 503);
    const access = await accessFor(appsDeps(), state.teamId, IMPORT_PROVIDER[kind]);
    if (!access) return c.json({ error: signInFirst(kind) }, 409);
    try {
      const choices = await chooser({ token: access.token, site: access.site, reader: NO_READER, fetch: deps.apps.fetch ?? fetch });
      return c.json({ choices });
    } catch (error) {
      if (error instanceof SignInLostError) return c.json({ error: signInFirst(kind) }, 409);
      console.error(`[imports] ${kind} choices failed`, error);
      return c.json({ error: `Couldn't load your ${nameOf(kind)} list. Try again later.` }, 502);
    }
  });

  // Changes what a Notion or Confluence import reads, and reads it again.
  internal.patch('/accounts/:accountId/sources/:sourceId/settings', async c => {
    const accountId = AccountId.safeParse(c.req.param('accountId'));
    const sourceId = AccountId.safeParse(c.req.param('sourceId'));
    if (!accountId.success || !sourceId.success) return c.json({ error: 'invalid request' }, 422);
    const state = await getAccountState(deps.db, accountId.data);
    if (!state) return c.json({ error: 'not found' }, 404);
    const existing = (await listSources(deps.db, state.teamId)).find(row => row.id === sourceId.data);
    if (!existing || !isImportKind(existing.kind)) return c.json({ error: 'not found' }, 404);
    const body = ImportSettingsBody.safeParse(await c.req.json().catch(() => null));
    if (!body.success) return c.json({ error: 'Choose what to import.' }, 422);
    const kept = settingsFor(existing.kind, body.data);
    if (!kept) return c.json({ error: `${nameOf(existing.kind)} has nothing to pick.` }, 422);
    if ('error' in kept) return c.json({ error: kept.error }, 422);
    const saved = await setImportSettings(deps.db, state.teamId, sourceId.data, kept.settings);
    if (!saved || !(await markReading(deps.db, state.teamId, saved.id))) return c.json({ error: 'not found' }, 404);
    await deps.enqueueRead(saved.id, saved.kind);
    return c.json({ source: sourceJson({ ...saved, status: 'reading' }) });
  });

  internal.post('/accounts/:accountId/sources/:sourceId/read', async c => {
    const accountId = AccountId.safeParse(c.req.param('accountId'));
    const sourceId = AccountId.safeParse(c.req.param('sourceId'));
    if (!accountId.success || !sourceId.success) return c.json({ error: 'invalid request' }, 422);
    const state = await getAccountState(deps.db, accountId.data);
    const kind = state ? await markReading(deps.db, state.teamId, sourceId.data) : null;
    if (!kind) return c.json({ error: 'not found' }, 404);
    await deps.enqueueRead(sourceId.data, kind);
    return c.json({ status: 'reading' });
  });

  internal.delete('/accounts/:accountId/sources/:sourceId', async c => {
    const accountId = AccountId.safeParse(c.req.param('accountId'));
    const sourceId = AccountId.safeParse(c.req.param('sourceId'));
    if (!accountId.success || !sourceId.success) return c.json({ error: 'invalid request' }, 422);
    const state = await getAccountState(deps.db, accountId.data);
    if (!state || !(await removeSource(deps.db, state.teamId, sourceId.data))) return c.json({ error: 'not found' }, 404);
    await deps.enqueueSync(state.teamId);
    return c.json({ status: 'removed' });
  });

  if (deps.apps) internal.route('/accounts/:accountId', connectorRoutes(appsDeps()));
  if (deps.apps) internal.route('/accounts/:accountId', actionCardRoutes(appsDeps()));
  internal.route('/', shopifyPrivacyRoutes(deps));
  internal.route('/accounts/:accountId/voice', voiceRoutes(deps.db, deps.voice));
  internal.route('/accounts/:accountId/answers', answerRoutes(deps));
  internal.route('/accounts/:accountId/auto_setup', autoSetupRoutes(deps));
  internal.route('/accounts/:accountId/train', trainRoutes(deps));
  internal.route('/accounts/:accountId/sessions', sessionRoutes(deps));
  internal.route('/accounts/:accountId/ai', draftingRoutes(deps));
  internal.route('/accounts/:accountId/spend', spendRoutes(deps));
  internal.route('/accounts/:accountId/staff', staffRoutes(deps));
  internal.route('/accounts/:accountId/report', reportRoutes(deps));
  internal.route('/accounts/:accountId/chats', chatHelperRoutes(deps));
  internal.route('/accounts/:accountId', contentRoutes(deps));
  internal.route('/accounts/:accountId', questionRoutes(deps));

  return internal;
}
