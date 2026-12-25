import type { CompiledAgent } from './compile.js';
import type { CartesiaTool } from './tools.js';

// A thin client for Cartesia's voice agents. Paths and fields follow https://docs.cartesia.ai/api-reference.

const API = 'https://api.cartesia.ai';
const AGENTS = '/v1/agents';
const NUMBERS = '/agents/phone-numbers';
const VERSION = '2026-08-14';
// Voice samples live here. The key is never sent anywhere else.
const FILES_HOST = 'files.cartesia.ai';
const TIMEOUT_MS = 20_000;
// A recording can be several megabytes.
const FILE_TIMEOUT_MS = 90_000;
const PAGE = 100;

export class CartesiaError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}
export const isGone = (error: unknown): boolean => error instanceof CartesiaError && error.status === 404;

interface Ref {
  id: string;
}

type CompiledAudio = CompiledAgent['config']['audio'];

export interface AgentBody {
  name: string;
  description: string;
  config: Omit<CompiledAgent['config'], 'audio'> & {
    audio: { input: CompiledAudio['input']; output: CompiledAudio['output'] & { pronunciation_dictionary_id: string | null } };
    tools: Ref[];
    knowledge_base_documents: Ref[];
    event_webhook_id: string;
    initiation_webhook_id: null;
  };
}

export interface CartesiaVoice {
  id: string;
  name: string;
  tagline?: string | null;
  description?: string | null;
  gender?: string | null;
  language: string;
  country?: string | null;
  accent?: string | null;
  access?: string;
  is_owner: boolean;
  status?: string;
  locales?: Array<{ locale: string }>;
  accents?: Array<{ locale: string; accent?: string | null; is_native?: boolean }>;
}

export interface PhoneNumber {
  id: string;
  number: string;
  label?: string | null;
}

export interface TwilioAccount {
  account_sid: string;
  api_key_sid: string;
  api_key_secret: string;
  region: 'us1' | 'ie1' | 'au1';
}

const REMOVE = { agent: AGENTS, dictionary: '/pronunciation-dicts', folder: '/agents/folders', document: '/agents/documents' } as const;
export type Removable = keyof typeof REMOVE;

export function createCartesiaClient(apiKey: string, fetchWith: typeof fetch = fetch) {
  const auth = { authorization: `Bearer ${apiKey}`, 'cartesia-version': VERSION };

  async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
    const response = await fetchWith(`${API}${path}`, {
      method,
      headers: { ...auth, 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    }).catch((error: Error) => {
      throw new CartesiaError(`Cartesia didn't answer (${error.name}).`, 503);
    });
    const text = await response.text();
    let data: unknown = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      // An error page from a proxy. The status says enough.
    }
    if (!response.ok) {
      const said = (data as { message?: unknown } | null)?.message;
      throw new CartesiaError(typeof said === 'string' ? said : `Cartesia answered with an error (${response.status}).`, response.status);
    }
    return data as T;
  }

  async function all<T>(path: string): Promise<T[]> {
    const rows: T[] = [];
    let after = '';
    do {
      const page = await call<{ data: T[]; has_more: boolean; next_page?: string | null }>('GET', `${path}?limit=${PAGE}${after && `&starting_after=${encodeURIComponent(after)}`}`);
      rows.push(...page.data);
      after = page.has_more ? (page.next_page ?? '') : '';
    } while (after);
    return rows;
  }

  const at = (path: string, id: string): string => `${path}/${encodeURIComponent(id)}`;

  return {
    createAgent: (body: AgentBody) => call<Ref>('POST', AGENTS, body),
    updateAgent: (id: string, body: AgentBody) => call<Ref>('PATCH', at(AGENTS, id), body),
    // One browser call. The token works once, for about four minutes, and only for this call.
    createSession: (agentId: string) =>
      call<{ url: string; token: string; call_id: string }>('POST', `${AGENTS}/websocket/${encodeURIComponent(agentId)}/sessions`, { dynamic_variables: {} }),
    cancelCall: (id: string) => call<unknown>('POST', `/agents/calls/${encodeURIComponent(id)}/cancel`),

    createTool: (tool: CartesiaTool) => call<Ref>('POST', `${AGENTS}/tools`, tool),
    updateTool: (id: string, { type: _type, ...tool }: CartesiaTool) => call<Ref>('PATCH', at(`${AGENTS}/tools`, id), tool),
    // The signing key comes back this once, and can't be read again.
    createWebhook: (name: string, url: string) => call<Ref & { secret: string }>('POST', `${AGENTS}/webhooks`, { name, url }),

    createDictionary: (name: string, items: CompiledAgent['pronunciations']) => call<Ref>('POST', '/pronunciation-dicts/', { name, items, access: 'private' }),
    createFolder: (name: string) => call<Ref>('POST', '/agents/folders', { name, parent_id: null }),
    createDocument: (folderId: string, name: string, content: string) => call<Ref>('POST', '/agents/documents', { folder_id: folderId, name, content }),
    async remove(kind: Removable, id: string): Promise<void> {
      await call<unknown>('DELETE', at(REMOVE[kind], id)).catch(error => {
        if (!isGone(error)) throw error;
      });
    },

    listVoices: () => all<CartesiaVoice>('/voices'),
    // Cartesia's recording of one voice. Its links can move, so they're looked up each time and never stored.
    async voiceSample(id: string): Promise<Response | null> {
      const voice = await call<{ preview_file_url?: string | null }>('GET', `${at('/voices', id)}?expand[]=preview_file_url`);
      const link = voice.preview_file_url && URL.canParse(voice.preview_file_url) ? new URL(voice.preview_file_url) : null;
      if (link?.protocol !== 'https:' || link.host !== FILES_HOST) return null;
      return fetchWith(link, { headers: auth, signal: AbortSignal.timeout(TIMEOUT_MS) });
    },
    recording: (callId: string) => fetchWith(`${API}/agents/calls/${encodeURIComponent(callId)}/audio`, { headers: auth, signal: AbortSignal.timeout(FILE_TIMEOUT_MS) }),

    provisionNumber: (label: string) => call<PhoneNumber>('POST', `${NUMBERS}/provision`, { label }),
    linkTwilio: (account: TwilioAccount, label: string) => call<Ref>('POST', `${NUMBERS}/providers`, { type: 'twilio', ...account, label }),
    importNumber: (number: string, label: string, providerId: string) => call<PhoneNumber>('POST', NUMBERS, { label, number, provider: { id: providerId } }),
    // null stops the number from answering.
    assignNumber: (id: string, agentId: string | null) => call<PhoneNumber>('PATCH', at(NUMBERS, id), { agent_id: agentId }),
    async releaseNumber(id: string): Promise<void> {
      await call<unknown>('DELETE', at(NUMBERS, id)).catch(error => {
        if (!isGone(error)) throw error;
      });
    },
  };
}
export type CartesiaClient = ReturnType<typeof createCartesiaClient>;
