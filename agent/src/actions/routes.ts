import { Hono, type Context } from 'hono';
import { z } from 'zod';
import type { AppsDeps } from '../apps.js';
import { openPass } from '../pass.js';
import { answer, propose, type ActionPass } from './gate.js';
import { PASS_LABEL } from './turn.js';

const ProposeBody = z.object({ charge_id: z.string().min(1).max(100) });
const AnswerBody = z.object({ answer: z.enum(['yes', 'no']) });

// The brain's propose_refund and confirm_refund tools call these with the pass it got for this turn.
export function actionToolRoutes(deps: AppsDeps): Hono {
  const app = new Hono();
  const passOf = (c: Context) => openPass<ActionPass>(deps.encryptionKey, PASS_LABEL, (c.req.header('authorization') ?? '').replace(/^Bearer /, ''));

  app.post('/propose', async c => {
    const pass = passOf(c);
    if (!pass) return c.json({ error: 'unauthorized' }, 401);
    const body = ProposeBody.safeParse(await c.req.json().catch(() => null));
    return body.success ? c.json(await propose(deps, pass, body.data.charge_id)) : c.json({ error: 'invalid request' }, 422);
  });

  app.post('/answer', async c => {
    const pass = passOf(c);
    if (!pass) return c.json({ error: 'unauthorized' }, 401);
    const body = AnswerBody.safeParse(await c.req.json().catch(() => null));
    return body.success ? c.json(await answer(deps, pass, body.data.answer)) : c.json({ error: 'invalid request' }, 422);
  });
  return app;
}
