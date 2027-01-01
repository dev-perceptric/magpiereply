import { z } from 'zod';
import { teamModes } from '../repo.js';
import { listSources } from '../sources.js';
import { accountTool, tool, type Tool } from './tool.js';

// Tools for finding an account and seeing what Magpie reads in it.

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
    description: 'List the websites, files, snippets and imports Magpie answers from, and whether each one has been read.',
    scope: 'magpie:read',
    input: z.object({}),
    run: async (deps, { teamId }) => {
      const sources = await listSources(deps.db, teamId);
      return {
        sources: sources.map(({ id, kind, title, fileName, url, status, pages, error }) => ({ id, kind, name: title ?? fileName ?? url, status, pages, error })),
      };
    },
  }),
};
