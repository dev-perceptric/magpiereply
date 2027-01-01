import { z } from 'zod';
import type { Db } from '../db.js';
import { pickAccount, teamIdFor, type McpAccount, type McpCaller, type Scope } from './caller.js';
import type { OauthDeps } from './oauth.js';

// What a tool of the MCP server is made of.

export interface McpServerDeps {
  db: Db;
  publicAppUrl: string;
  // Lets people sign in from their AI app; left out while MCP_OAUTH is off.
  oauth?: OauthDeps;
}

export interface Tool<Input extends z.ZodType = z.ZodType> {
  description: string;
  scope: Scope;
  input: Input;
  run: (deps: McpServerDeps, caller: McpCaller, input: z.output<Input>) => Promise<Record<string, unknown>>;
}
// Ties each tool's run to its own input schema, then forgets the type so the tools fit in one list.
export const tool = <Input extends z.ZodType>(definition: Tool<Input>): Tool => definition as unknown as Tool;

export const AccountId = z
  .number()
  .int()
  .positive()
  .optional()
  .describe('Which account, from list_accounts. Needed when you manage more than one.');

interface ConnectedAccount {
  caller: McpCaller;
  account: McpAccount;
  teamId: number;
}
interface AccountTool<Input extends z.ZodObject> extends Omit<Tool<Input>, 'run'> {
  run: (deps: McpServerDeps, connected: ConnectedAccount, input: z.output<Input>) => Promise<Record<string, unknown>>;
}
// A tool that works on one account Magpie is connected to. The account is settled before the tool reads or writes anything.
export const accountTool = <Input extends z.ZodObject>({ run, ...definition }: AccountTool<Input>): Tool => ({
  ...definition,
  input: definition.input.extend({ account_id: AccountId }),
  run: async (deps, caller, input) => {
    const { account_id: accountId, ...rest } = input as { account_id?: number };
    const account = pickAccount(caller, accountId);
    const teamId = await teamIdFor(deps.db, account);
    return run(deps, { caller, account, teamId }, rest as z.output<Input>);
  },
});
