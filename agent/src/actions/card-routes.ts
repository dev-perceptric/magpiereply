import { Hono, type Context } from 'hono';
import { z } from 'zod';
import type { AppsDeps } from '../apps.js';
import { getAccountState } from '../repo.js';
import { cardsFor, decide, DecisionError, DECISIONS, type Actor } from './decide.js';

const Id = z.coerce.number().int().positive();
const MAX_CUSTOMER_MESSAGE = 1000;

const ActorBody = z.object({
  id: z.number().int().positive(),
  name: z.string().min(1).max(200),
  admin: z.boolean(),
  team_ids: z.array(z.number().int()),
});
const CardsBody = z.object({ conversation_id: Id, actor: ActorBody });
const DecisionBody = CardsBody.extend({
  fingerprint: z.string().min(1).max(100),
  customer_message: z
    .string()
    .trim()
    .min(1, 'Write a message for the customer.')
    .max(MAX_CUSTOMER_MESSAGE, `Keep the message under ${MAX_CUSTOMER_MESSAGE.toLocaleString('en-US')} characters.`)
    .optional(),
});

const toActor = ({ team_ids: teamIds, ...rest }: z.infer<typeof ActorBody>): Actor => ({ ...rest, teamIds });

// The card above the reply box. The app checks who is asking and that they can see the conversation, then calls these.
// Mounted under /accounts/:accountId.
export function actionCardRoutes(deps: AppsDeps): Hono {
  const app = new Hono();

  const read = async <T>(c: Context, schema: z.ZodType<T>): Promise<{ teamId: number | null; body: T }> => {
    const parsed = schema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) throw new DecisionError(parsed.error.issues[0]?.message ?? 'invalid request', 422);
    const accountId = Id.safeParse(c.req.param('accountId'));
    const state = accountId.success ? await getAccountState(deps.db, accountId.data) : null;
    return { teamId: state?.teamId ?? null, body: parsed.data };
  };

  app.onError((error, c) => {
    if (error instanceof DecisionError) return c.json({ error: error.message }, error.status);
    throw error;
  });

  // A POST, because it carries who is asking.
  app.post('/actions/list', async c => {
    const { teamId, body } = await read(c, CardsBody);
    return c.json({ actions: teamId === null ? [] : await cardsFor(deps, teamId, body.conversation_id, toActor(body.actor)) });
  });

  app.post('/actions/:actionId/:decision', async c => {
    const actionId = Id.safeParse(c.req.param('actionId'));
    const decision = z.enum(DECISIONS).safeParse(c.req.param('decision'));
    const { teamId, body } = await read(c, DecisionBody);
    if (!actionId.success || !decision.success || teamId === null) return c.json({ error: 'not found' }, 404);
    const action = await decide(deps, teamId, {
      actionId: actionId.data,
      conversationId: body.conversation_id,
      decision: decision.data,
      actor: toActor(body.actor),
      fingerprint: body.fingerprint,
      customerMessage: body.customer_message,
    });
    return c.json({ action });
  });
  return app;
}
