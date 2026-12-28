// A small client for the MagpieReply app API (the Chatwoot fork). The agent uses its bot key for
// day-to-day work, and an admin key only once, when a team is set up.

import type { AppCompany, AppContact } from './train/customer-data.js';

export class AppApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export interface AppMessage {
  id: number;
  content: string | null;
  message_type: number | string;
  private: boolean;
  created_at: number;
  sender?: { id: number; type?: string; name?: string } | null;
  attachments?: AppAttachment[];
}

export interface AppAttachment {
  id: number;
  // image, audio, video, file, location, contact and a few social post kinds.
  file_type: string;
  data_url?: string | null;
  file_size?: number | null;
  extension?: string | null;
  // What was said in a voice note, once it's written out.
  transcribed_text?: string | null;
  // What the file says, as Magpie reads it. Filled in by attachments.ts and never sent by the app.
  read?: string;
}

export interface AppConversation {
  id: number;
  status?: string;
  inbox_id?: number;
  additional_attributes?: Record<string, unknown> | null;
  custom_attributes?: Record<string, unknown> | null;
  meta: {
    sender?: {
      id?: number;
      name?: string | null;
      email?: string | null;
      identifier?: string | null;
      phone_number?: string | null;
    } | null;
    channel?: string | null;
    // Who the conversation is assigned to: a person ('User') or a bot ('AgentBot').
    assignee?: { id?: number } | null;
    assignee_type?: string | null;
    // Whether the channel is inside its business hours, or null when it has none.
    inbox_open?: boolean | null;
    // False when the team's credits are used up and this conversation isn't covered yet.
    plan_covers?: boolean;
    hmac_verified?: boolean | null;
  };
}

export interface AppPortal {
  id: number;
  slug: string;
  name: string;
  custom_domain: string | null;
  archived: boolean;
}

export interface AppArticle {
  id: number;
  slug: string;
  title: string;
  content: string | null;
  status: string;
  updated_at: number;
}

export interface CreatedBot {
  id: number;
  access_token: string;
  secret: string;
}

// A finished phone call, for the inbox.
export interface VoiceCallRecord {
  call_id: number;
  agent_name: string;
  caller: string;
  caller_name: string;
  started_at: string;
  seconds: number;
  summary: string;
  message: { text: string; phone: string } | null;
  needs_reply: boolean;
  transcript: Array<{ who: 'agent' | 'caller'; text: string }>;
}

export interface CallInbox {
  // Adds a phone call to the inbox as a conversation. The same call again answers with the same conversation.
  addVoiceCall(accountId: number, call: VoiceCallRecord): Promise<{ conversation_id: number }>;
}

export interface ShownSource {
  title: string;
  url: string;
}

export interface AppClient {
  getConversation(accountId: number, conversationId: number): Promise<AppConversation>;
  // The newest messages, or with `before` the ones older than that message id (about 20 at a time).
  listMessages(accountId: number, conversationId: number, before?: number): Promise<AppMessage[]>;
  // Asks the app to email a customer their Magpie verification code (the app's mailer sends it).
  sendVerificationEmail(accountId: number, email: string, code: string): Promise<void>;
  createPrivateNote(accountId: number, conversationId: number, content: string): Promise<void>;
  // Moves a conversation to Open, so the team sees it. A bot on an inbox files new conversations as Pending.
  openConversation(accountId: number, conversationId: number): Promise<void>;
  resolveConversation(accountId: number, conversationId: number): Promise<void>;
  // A customer's picture (shrunk to a JPEG) or voice note. Null when the app can't open it.
  readAttachment(accountId: number, attachmentId: number): Promise<{ data: Uint8Array<ArrayBuffer>; type: string } | null>;
  // Shows what was said under the voice note, for the team.
  saveTranscript(accountId: number, attachmentId: number, text: string): Promise<void>;
  // Replaces the conversation's whole custom attribute hash, so pass the merged one.
  setConversationAttributes(accountId: number, conversationId: number, attributes: Record<string, unknown>): Promise<void>;
  // A reply the customer sees. Only ever called when a teammate clicks Send in the side panel.
  // `sources` are the pages website chat lists under the answer. `isAnswer` marks Magpie's own answers, which plans
  // count; a hand-off, a closing message or a draft a teammate sends isn't one.
  sendReply(accountId: number, conversationId: number, content: string, sources?: ShownSource[], isAnswer?: boolean): Promise<void>;
  // The conversation's labels.
  listConversationLabels(accountId: number, conversationId: number): Promise<string[]>;
  // Replaces the conversation's whole label list, so pass the merged one.
  setConversationLabels(accountId: number, conversationId: number, labels: string[]): Promise<void>;
  getContact(accountId: number, contactId: number): Promise<AppContact>;
  getCompany(accountId: number, companyId: number): Promise<AppCompany>;
  listTeams(accountId: number): Promise<Array<{ id: number; name: string }>>;
  // Assigns the conversation to a team.
  assignTeam(accountId: number, conversationId: number, teamId: number): Promise<void>;
  setPriority(accountId: number, conversationId: number, priority: 'low' | 'medium' | 'high' | 'urgent'): Promise<void>;
  listPortals(accountId: number): Promise<AppPortal[]>;
  listPublishedArticles(accountId: number, portalSlug: string, page: number): Promise<AppArticle[]>;
}

export interface AppAdminClient {
  createAgentBot(accountId: number, bot: { name: string; description: string; outgoingUrl: string }): Promise<CreatedBot>;
  setInboxBot(accountId: number, inboxId: number, botId: number): Promise<void>;
  createDashboardApp(accountId: number, app: { title: string; url: string }): Promise<{ id: number }>;
}

// The file is gone, or isn't a picture or voice note Magpie can read.
const UNREADABLE = [404, 422];
const FILE_TIMEOUT_MS = 30_000;

async function request<T>(baseUrl: string, token: string, method: string, path: string, body?: unknown): Promise<T> {
  const response = await fetch(new URL(path, baseUrl), {
    method,
    headers: { api_access_token: token, 'content-type': 'application/json', accept: 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) {
    throw new AppApiError(`${method} ${path} failed with ${response.status}`, response.status);
  }
  const text = await response.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

export function createAppClient(baseUrl: string, botToken: string): AppClient & CallInbox {
  return {
    async addVoiceCall(accountId, call) {
      return request<{ conversation_id: number }>(baseUrl, botToken, 'POST', `/api/v1/accounts/${accountId}/ai_agent/voice_calls`, call);
    },
    async getConversation(accountId, conversationId) {
      return request<AppConversation>(baseUrl, botToken, 'GET', `/api/v1/accounts/${accountId}/conversations/${conversationId}`);
    },
    async getContact(accountId, contactId) {
      const data = await request<{ payload: AppContact }>(baseUrl, botToken, 'GET', `/api/v1/accounts/${accountId}/contacts/${contactId}`);
      return data.payload;
    },
    async getCompany(accountId, companyId) {
      const data = await request<{ payload: AppCompany }>(baseUrl, botToken, 'GET', `/api/v1/accounts/${accountId}/companies/${companyId}`);
      return data.payload;
    },
    async readAttachment(accountId, attachmentId) {
      const response = await fetch(new URL(`/api/v1/accounts/${accountId}/ai_agent/attachments/${attachmentId}`, baseUrl), {
        headers: { api_access_token: botToken },
        signal: AbortSignal.timeout(FILE_TIMEOUT_MS),
      });
      if (UNREADABLE.includes(response.status)) return null;
      if (!response.ok) throw new AppApiError(`reading attachment ${attachmentId} failed with ${response.status}`, response.status);
      const type = response.headers.get('content-type')?.split(';')[0] ?? '';
      return { data: new Uint8Array(await response.arrayBuffer()), type };
    },
    async saveTranscript(accountId, attachmentId, text) {
      await request(baseUrl, botToken, 'PUT', `/api/v1/accounts/${accountId}/ai_agent/attachments/${attachmentId}`, { transcribed_text: text });
    },
    async listTeams(accountId) {
      const teams = await request<Array<{ id: number; name: string }>>(baseUrl, botToken, 'GET', `/api/v1/accounts/${accountId}/teams`);
      return teams.map(({ id, name }) => ({ id, name }));
    },
    async assignTeam(accountId, conversationId, teamId) {
      await request(baseUrl, botToken, 'POST', `/api/v1/accounts/${accountId}/conversations/${conversationId}/assignments`, { team_id: teamId });
    },
    async setPriority(accountId, conversationId, priority) {
      await request(baseUrl, botToken, 'POST', `/api/v1/accounts/${accountId}/conversations/${conversationId}/toggle_priority`, { priority });
    },
    async listMessages(accountId, conversationId, before) {
      const query = before === undefined ? '' : `?before=${before}`;
      const data = await request<{ payload: AppMessage[] }>(
        baseUrl,
        botToken,
        'GET',
        `/api/v1/accounts/${accountId}/conversations/${conversationId}/messages${query}`,
      );
      return data.payload;
    },
    async sendVerificationEmail(accountId, email, code) {
      await request(baseUrl, botToken, 'POST', `/api/v1/accounts/${accountId}/ai_agent/verification_emails`, { email, code });
    },
    async createPrivateNote(accountId, conversationId, content) {
      await request(baseUrl, botToken, 'POST', `/api/v1/accounts/${accountId}/conversations/${conversationId}/messages`, {
        content,
        private: true,
        message_type: 'outgoing',
      });
    },
    async openConversation(accountId, conversationId) {
      await request(baseUrl, botToken, 'POST', `/api/v1/accounts/${accountId}/conversations/${conversationId}/toggle_status`, {
        status: 'open',
      });
    },
    async resolveConversation(accountId, conversationId) {
      await request(baseUrl, botToken, 'POST', `/api/v1/accounts/${accountId}/conversations/${conversationId}/toggle_status`, {
        status: 'resolved',
      });
    },
    async setConversationAttributes(accountId, conversationId, attributes) {
      await request(baseUrl, botToken, 'POST', `/api/v1/accounts/${accountId}/conversations/${conversationId}/custom_attributes`, {
        custom_attributes: attributes,
      });
    },
    async listConversationLabels(accountId, conversationId) {
      const data = await request<{ payload: string[] }>(baseUrl, botToken, 'GET', `/api/v1/accounts/${accountId}/conversations/${conversationId}/labels`);
      return data.payload;
    },
    async setConversationLabels(accountId, conversationId, labels) {
      await request(baseUrl, botToken, 'POST', `/api/v1/accounts/${accountId}/conversations/${conversationId}/labels`, { labels });
    },
    async sendReply(accountId, conversationId, content, sources = [], isAnswer = false) {
      const contentAttributes = { ...(sources.length > 0 && { magpie_sources: sources }), ...(isAnswer && { magpie_answer: true }) };
      await request(baseUrl, botToken, 'POST', `/api/v1/accounts/${accountId}/conversations/${conversationId}/messages`, {
        content,
        private: false,
        message_type: 'outgoing',
        ...(Object.keys(contentAttributes).length > 0 && { content_attributes: contentAttributes }),
      });
    },
    async listPortals(accountId) {
      const data = await request<{ payload: AppPortal[] }>(baseUrl, botToken, 'GET', `/api/v1/accounts/${accountId}/portals`);
      return data.payload;
    },
    async listPublishedArticles(accountId, portalSlug, page) {
      const data = await request<{ payload: AppArticle[] }>(
        baseUrl,
        botToken,
        'GET',
        `/api/v1/accounts/${accountId}/portals/${encodeURIComponent(portalSlug)}/articles?status=published&page=${page}`,
      );
      return data.payload.filter(article => article.status === 'published');
    },
  };
}

export function createAppAdminClient(baseUrl: string, adminToken: string): AppAdminClient {
  return {
    async createAgentBot(accountId, bot) {
      return request<CreatedBot>(baseUrl, adminToken, 'POST', `/api/v1/accounts/${accountId}/agent_bots`, {
        name: bot.name,
        description: bot.description,
        outgoing_url: bot.outgoingUrl,
        bot_type: 'webhook',
      });
    },
    async setInboxBot(accountId, inboxId, botId) {
      await request(baseUrl, adminToken, 'POST', `/api/v1/accounts/${accountId}/inboxes/${inboxId}/set_agent_bot`, {
        agent_bot: botId,
      });
    },
    async createDashboardApp(accountId, app) {
      return request<{ id: number }>(baseUrl, adminToken, 'POST', `/api/v1/accounts/${accountId}/dashboard_apps`, {
        dashboard_app: { title: app.title, content: [{ type: 'frame', url: app.url }] },
      });
    },
  };
}
