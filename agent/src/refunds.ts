// Turns refunds on or off for one account. Run in agent-worker:
//   node dist/refunds.js 12 on        administrators approve
//   node dist/refunds.js 12 on 4      people in the app's team 4 approve too, and get the conversations
//   node dist/refunds.js 12 off       no new refunds; approved ones are still checked
//   node dist/refunds.js 12           shows the setting
import { loadConfig } from './config.js';
import { createDb, migrate } from './db.js';

const [account, state, approvers] = process.argv.slice(2);
const isId = (value: string | undefined): boolean => /^[1-9]\d*$/.test(value ?? '');
if (!isId(account) || ![undefined, 'on', 'off'].includes(state) || (approvers !== undefined && !(state === 'on' && isId(approvers)))) {
  console.error('Usage: node dist/refunds.js <account id> [on|off] [team id]');
  process.exit(1);
}

const db = createDb(loadConfig().DATABASE_URL);
await migrate(db);
if (state) {
  await db.query('update agent.teams set refunds_enabled = $2, refund_team_id = $3 where account_id = $1', [account, state === 'on', approvers ?? null]);
}
const result = await db.query<{ refunds_enabled: boolean; refund_team_id: string | null }>('select refunds_enabled, refund_team_id from agent.teams where account_id = $1', [account]);
const team = result.rows[0];
if (!team) console.error(`Account ${account} isn't connected to Magpie AI.`);
else console.log(`refunds: ${team.refunds_enabled ? 'on' : 'off'}, approved by: ${team.refund_team_id ? `administrators and team ${team.refund_team_id}` : 'administrators'}`);
await db.end();
process.exit(team ? 0 : 1);
