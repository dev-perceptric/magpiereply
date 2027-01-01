import { Hono } from 'hono';
import { inTransaction, type Db } from './db.js';
import { decrypt, hashHookId, verifyWebhookSignature } from './crypto.js';
import { findTeamByHookHash, isInboxEnabled, saveEvent } from './repo.js';
import { learnFromReply } from './content.js';
import { markPersonReplied, markReopened, markResolved } from './trust.js';
import { finishComposioConnect, finishConnect, mcpUrlFor, PROVIDERS, type AppsDeps, type ConnectOutcome, type Provider } from './apps.js';
import { actionToolRoutes } from './actions/routes.js';
import { lookupRunRoutes } from './lookups/routes.js';
import { finishShopifyConnect } from './shopify-auth.js';
import { listTools } from './mcp.js';
import type { TurnJob } from './queue.js';
import { createPanelRoutes, type PanelDeps } from './panel.js';
import { createInternalRoutes, type InternalDeps } from './internal.js';
import { mcpServerRoutes } from './mcp-server.js';
import { RESOURCE_PATH, resourceRoutes } from './mcp/oauth.js';
import type { McpServerDeps } from './mcp/tool.js';
import type { VoiceDeps } from './voice/publisher.js';
import { voicePublicRoutes } from './voice/public.js';

// What the app sends for a new message (only the fields we use).
interface MessageEvent {
  event?: string;
  id?: number;
  content?: string;
  message_type?: string;
  private?: boolean;
  sender?: { type?: string };
  account?: { id?: number };
  inbox?: { id?: number };
  conversation?: { id?: number };
  // On conversation events, where the conversation is the event itself.
  status?: string;
  inbox_id?: number;
}

export interface HttpDeps {
  db: Db;
  encryptionKey: string;
  // Queues a turn; returns false when one is already waiting for this conversation.
  enqueueTurn: (job: TurnJob) => Promise<boolean>;
  healthCheck: () => Promise<void>;
  // The drafts side panel; left out where it isn't needed (the webhook tests).
  panel?: Omit<PanelDeps, 'db' | 'encryptionKey'>;
  // The app's Settings → AI agent page; left out when INTERNAL_API_KEY isn't set.
  internal?: Omit<InternalDeps, 'db' | 'encryptionKey'>;
  // Where app sign-ins come back to, and where the admin is sent afterwards.
  apps?: Omit<AppsDeps, 'db' | 'encryptionKey'> & { publicAppUrl: string };
  // The MCP server a team's own AI apps connect to; publicAppUrl is where its review links point.
  mcp?: Omit<McpServerDeps, 'db'>;
  // What Cartesia calls during and after a phone call.
  voice?: VoiceDeps;
}

// A new customer message we should answer. Everything else is acknowledged and ignored.
function isCustomerMessage(event: MessageEvent): boolean {
  return (
    event.event === 'message_created' &&
    event.message_type === 'incoming' &&
    event.private !== true &&
    typeof event.id === 'number' &&
    typeof event.conversation?.id === 'number' &&
    typeof event.inbox?.id === 'number'
  );
}

// The app puts a conversation back in Pending when a customer returns after it was resolved, or when a teammate gives it
// to Magpie. Pending is Magpie's list, so it takes another look.
function isGivenToMagpie(event: MessageEvent): event is MessageEvent & { id: number; inbox_id: number } {
  return (
    event.event === 'conversation_status_changed' &&
    event.status === 'pending' &&
    typeof event.id === 'number' &&
    typeof event.inbox_id === 'number'
  );
}

// Outcomes for the AI agent page: a teammate replied, or the conversation was resolved or reopened. Returns true when
// the event was one of these. Only conversations Magpie worked on are updated.
async function recordOutcome(db: Db, team: { id: number; mode: string }, event: MessageEvent): Promise<boolean> {
  if (event.event === 'conversation_resolved' && typeof event.id === 'number') {
    await markResolved(db, team.id, event.id);
    return true;
  }
  if (event.event === 'conversation_opened' && typeof event.id === 'number') {
    await markReopened(db, team.id, event.id);
    return true;
  }
  const byPerson = event.message_type === 'outgoing' && event.private !== true && event.sender?.type === 'user';
  if (event.event === 'message_created' && byPerson && typeof event.conversation?.id === 'number') {
    await markPersonReplied(db, team.id, event.conversation.id);
    if (typeof event.content === 'string' && event.content.trim()) {
      const isMagpieOn = team.mode !== 'off' && event.inbox?.id !== undefined && (await isInboxEnabled(db, team.id, event.inbox.id));
      await learnFromReply(db, team.id, event.conversation.id, event.content, isMagpieOn);
    }
    return true;
  }
  return false;
}

export function createHttpApp(deps: HttpDeps): Hono {
  const app = new Hono();

  app.get('/health', async c => {
    try {
      await deps.healthCheck();
      return c.json({ status: 'ok' });
    } catch {
      return c.json({ status: 'unavailable' }, 503);
    }
  });

  // Teams connected before the rename have the second address saved on their bot, so it keeps working.
  app.on('POST', ['/hooks/magpie/:hookId', '/hooks/chatwoot/:hookId'], async c => {
    const team = await findTeamByHookHash(deps.db, hashHookId(c.req.param('hookId')));
    if (!team) return c.json({ error: 'not found' }, 404);

    const body = await c.req.text();
    const signed = verifyWebhookSignature({
      secret: decrypt(team.botSecretEnc, deps.encryptionKey),
      timestamp: c.req.header('x-chatwoot-timestamp'),
      signature: c.req.header('x-chatwoot-signature'),
      body,
    });
    if (!signed) return c.json({ error: 'invalid signature' }, 401);

    let event: MessageEvent;
    try {
      event = JSON.parse(body) as MessageEvent;
    } catch {
      return c.json({ error: 'invalid body' }, 400);
    }

    if (event.account?.id !== team.accountId) return c.json({ error: 'wrong account' }, 403);
    if (await recordOutcome(deps.db, team, event)) return c.json({ status: 'recorded' });
    if (isGivenToMagpie(event)) {
      await markReopened(deps.db, team.id, event.id);
      if (team.mode === 'off' || !(await isInboxEnabled(deps.db, team.id, event.inbox_id))) return c.json({ status: 'ignored' });
      const queued = await deps.enqueueTurn({ teamId: team.id, conversationId: event.id, inboxId: event.inbox_id });
      return c.json({ status: queued ? 'queued' : 'already queued' });
    }
    if (team.mode === 'off' || !isCustomerMessage(event)) return c.json({ status: 'ignored' });
    if (!(await isInboxEnabled(deps.db, team.id, event.inbox!.id!))) return c.json({ status: 'ignored' });

    const conversationId = event.conversation!.id!;
    // Together, so when queueing fails the app's next delivery of this message isn't taken for a duplicate.
    const status = await inTransaction(deps.db, async client => {
      const isNew = await saveEvent(client, {
        teamId: team.id,
        kind: 'message_created',
        messageId: event.id!,
        conversationId,
        deliveryId: c.req.header('x-chatwoot-delivery'),
        payload: event,
      });
      if (!isNew) return 'duplicate';
      const queued = await deps.enqueueTurn({ teamId: team.id, conversationId, inboxId: event.inbox!.id! });
      return queued ? 'queued' : 'already queued';
    });
    return c.json({ status });
  });

  if (deps.voice) app.route('/voice', voicePublicRoutes(deps.voice));

  if (deps.apps) {
    const appsDeps = { db: deps.db, encryptionKey: deps.encryptionKey, ...deps.apps };
    // Where the admin goes next, with how the sign-in went: apps used for lookups (Shopify included) to Connectors,
    // import-only apps to Content. A Shopify sign-in started from Content's Import dialog is passed on to Content by
    // the dashboard.
    const backTo = (outcome: ConnectOutcome): string => {
      const importOnly = outcome.provider !== null && !PROVIDERS[outcome.provider].usedFor.includes('lookups');
      const back = new URL(`/app/accounts/${outcome.accountId}/ai-agent/${importOnly ? 'content' : 'connectors'}`, deps.apps!.publicAppUrl);
      back.search = new URLSearchParams({ app: outcome.provider ?? '', result: outcome.ok ? 'connected' : 'failed', message: outcome.message }).toString();
      return back.toString();
    };

    // The app's sign-in page sends the admin back here. Shopify's callback is the one signed with an hmac and naming
    // the store.
    app.get('/connect/callback', async c => {
      const query = c.req.query();
      const outcome =
        query.hmac && query.shop
          ? await finishShopifyConnect(appsDeps, query)
          : await finishConnect(
              appsDeps,
              { code: query.code, state: query.state, error: query.error },
              async (provider: Provider, token: string) => (await listTools(mcpUrlFor(provider), token, appsDeps.fetch)).length,
            );
      return outcome.accountId === null ? c.text(outcome.message, 400) : c.redirect(backTo(outcome));
    });

    app.get('/connect/composio', async c => {
      const outcome = await finishComposioConnect(appsDeps, { state: c.req.query('state'), status: c.req.query('status') });
      return outcome.accountId === null ? c.text(outcome.message, 400) : c.redirect(backTo(outcome));
    });

    app.route('/lookups', lookupRunRoutes(appsDeps));
    app.route('/actions', actionToolRoutes(appsDeps));
  }

  if (deps.internal) {
    app.route('/internal', createInternalRoutes({ db: deps.db, encryptionKey: deps.encryptionKey, ...deps.internal }));
  }

  if (deps.mcp) {
    app.route('/mcp', mcpServerRoutes({ db: deps.db, ...deps.mcp }));
    if (deps.mcp.oauth) app.route(RESOURCE_PATH, resourceRoutes(deps.mcp.oauth));
  }

  if (deps.panel) {
    app.route('/panel', createPanelRoutes({ db: deps.db, encryptionKey: deps.encryptionKey, ...deps.panel }));
  }

  return app;
}
