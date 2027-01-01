import { z } from 'zod';
import { teamModes } from '../repo.js';
import { listSources } from '../sources.js';
import { pickAccount, ToolError, type McpCaller } from './caller.js';
import { callApp, mayHaveWorked } from './oauth.js';
import { AccountId, accountTool, tool, type McpServerDeps, type Tool } from './tool.js';

// Tools for finding or making an account, and for what Magpie reads in it.

const MadeAccount = z.object({
  account: z.object({ id: z.number(), name: z.string() }),
  created: z.boolean(),
  connected: z.boolean(),
  trial_ends_at: z.string().nullable(),
  url: z.string(),
});
const AddedWebsite = z.object({ source: z.object({ id: z.number(), url: z.string(), status: z.string() }) });

// Makes something in the app. Only people who signed in have magpie:manage, so OAuth is on here.
async function make<Answer extends z.ZodType>(
  deps: McpServerDeps,
  caller: McpCaller,
  path: string,
  request: { body: object; checkWith: string; answer: Answer },
): Promise<z.output<Answer>> {
  const { body, checkWith, answer } = request;
  const made = answer.safeParse(await callApp(deps.oauth!, caller, path, { body, checkWith }));
  if (made.success) return made.data;
  console.error(`[mcp] POST ${path} gave an answer we can't read`);
  throw new ToolError(mayHaveWorked(checkWith));
}

export const ACCOUNT_TOOLS: Record<string, Tool> = {
  list_accounts: tool({
    description: 'List the accounts you can work on, whether Magpie is connected to each, and its mode: off, draft or auto.',
    scope: 'magpie:read',
    input: z.object({}),
    run: async (deps, caller) => {
      const modes = await teamModes(deps.db, caller.accounts.map(account => account.id));
      return { accounts: caller.accounts.map(({ id, name }) => ({ id, name, connected: modes.has(id), mode: modes.get(id) ?? null })) };
    },
  }),
  list_sources: accountTool({
    description: 'List the websites, files, snippets and imports the team added, and whether each one has been read.',
    scope: 'magpie:read',
    input: z.object({}),
    run: async (deps, { teamId }) => {
      const sources = await listSources(deps.db, teamId);
      return {
        sources: sources.map(({ id, kind, title, fileName, url, status, pages, error }) => ({ id, kind, name: title ?? fileName ?? url, status, pages, error })),
      };
    },
  }),
  create_account: tool({
    description: 'Make a new MagpieReply account for one brand or app. It starts a free trial. Ask the person before you use this.',
    scope: 'magpie:manage',
    input: z.object({ name: z.string().describe('The name of the brand or app, up to 255 characters. A name they already use gives back that account.') }),
    run: async (deps, caller, { name }) => {
      const made = await make(deps, caller, '/internal/mcp/accounts', { body: { name }, checkWith: 'list_accounts', answer: MadeAccount });
      const next = made.connected
        ? 'Add the website with add_website, then suggest its training with propose_changes.'
        : "Magpie isn't connected yet. add_website will try again.";
      return { ...made, next };
    },
  }),
  // Not an accountTool, because Rails connects Magpie to the account when it has to.
  add_website: tool({
    description: 'Give Magpie a website to read, so it can answer from it. Reading takes a while: list_sources shows when it is done.',
    scope: 'magpie:manage',
    input: z.object({ account_id: AccountId, url: z.string().describe('The address of the website, starting with https://') }),
    run: async (deps, caller, { account_id: accountId, url }) => {
      const account = pickAccount(caller, accountId);
      return make(deps, caller, `/internal/mcp/accounts/${account.id}/websites`, { body: { url }, checkWith: 'list_sources', answer: AddedWebsite });
    },
  }),
};
