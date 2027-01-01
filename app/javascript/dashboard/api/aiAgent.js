/* global axios */
import ApiClient from './ApiClient';

// The AI Agent tab: Magpie's training, tests, channels and how it's doing.
class AiAgentAPI extends ApiClient {
  constructor() {
    super('ai_agent', { accountScoped: true });
  }

  show() {
    return axios.get(this.url);
  }

  update({ enabled, inboxIds, mode = 'draft' }) {
    return axios.patch(this.url, {
      ai_agent: { enabled, mode, inbox_ids: inboxIds },
    });
  }

  summary() {
    return axios.get(`${this.url}/summary`);
  }

  runs(before) {
    return axios.get(`${this.url}/runs`, { params: before ? { before } : {} });
  }

  run(id) {
    return axios.get(`${this.url}/runs/${id}`);
  }

  sessions(filters = {}, config = {}) {
    return axios.get(`${this.url}/sessions`, { params: filters, ...config });
  }

  session(conversationId) {
    return axios.get(`${this.url}/sessions/${conversationId}`);
  }

  spend(days = 30, config = {}) {
    return axios.get(`${this.url}/spend`, { params: { days }, ...config });
  }

  setCaps({ monthlyCapUsd, conversationCapUsd }) {
    return axios.put(`${this.url}/caps`, {
      monthly_cap_usd: monthlyCapUsd,
      conversation_cap_usd: conversationCapUsd,
    });
  }

  tests() {
    return axios.get(`${this.url}/tests`);
  }

  startTest() {
    return axios.post(`${this.url}/tests`);
  }

  testCases(id) {
    return axios.get(`${this.url}/tests/${id}`);
  }

  questions() {
    return axios.get(`${this.url}/questions`);
  }

  addQuestion({ question, expected }) {
    return axios.post(`${this.url}/questions`, { question, expected });
  }

  removeQuestion(id) {
    return axios.delete(`${this.url}/questions/${id}`);
  }

  runQuestions() {
    return axios.post(`${this.url}/questions/run`);
  }

  apps() {
    return axios.get(`${this.url}/apps`);
  }

  // Shopify also takes the store's address (name.myshopify.com).
  // Shopify needs the store's address ({ shop }), and an app without a sign-in page its key ({ api_key }).
  connectApp(provider, details) {
    return axios.post(`${this.url}/apps/${provider}/connect`, details);
  }

  disconnectApp(provider) {
    return axios.delete(`${this.url}/apps/${provider}`);
  }

  // Which of an app's lookups Magpie may use, such as HubSpot's tickets.
  setAppLookups(provider, enabled) {
    return axios.put(`${this.url}/apps/${provider}/lookups`, { enabled });
  }

  testApp(provider, { lookup, email }) {
    return axios.post(`${this.url}/apps/${provider}/test`, { lookup, email });
  }

  connectors() {
    return axios.get(`${this.url}/connectors`);
  }

  createConnector(connector) {
    return axios.post(`${this.url}/connectors`, connector);
  }

  updateConnector(id, connector) {
    return axios.put(`${this.url}/connectors/${id}`, connector);
  }

  setConnectorEnabled(id, enabled) {
    return axios.put(`${this.url}/connectors/${id}/enabled`, { enabled });
  }

  removeConnector(id) {
    return axios.delete(`${this.url}/connectors/${id}`);
  }

  // Asks the API about one customer and returns the fields it answered with. Nothing is saved.
  testConnector(request) {
    return axios.post(`${this.url}/connectors/test`, request);
  }

  sources() {
    return axios.get(`${this.url}/sources`);
  }

  addWebsite(url) {
    return axios.post(`${this.url}/sources`, { url });
  }

  // Settings are { page_ids } for Notion or { space_keys } for Confluence; Zendesk also takes the help center's url.
  addImport({ kind, url, settings }) {
    return axios.post(`${this.url}/sources`, { kind, url, settings });
  }

  importChoices(kind) {
    return axios.get(`${this.url}/imports/${kind}/choices`);
  }

  setImportSettings(id, settings) {
    return axios.patch(`${this.url}/sources/${id}/settings`, { settings });
  }

  addFile(file) {
    const form = new FormData();
    form.append('file', file);
    return axios.post(`${this.url}/sources`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  }

  readSource(id) {
    return axios.post(`${this.url}/sources/${id}/read`);
  }

  removeSource(id) {
    return axios.delete(`${this.url}/sources/${id}`);
  }

  addSnippet({ title, body, gapId }) {
    return axios.post(`${this.url}/snippets`, {
      title,
      body,
      ...(gapId ? { gap_id: gapId } : {}),
    });
  }

  updateSnippet(id, { title, body }) {
    return axios.put(`${this.url}/snippets/${id}`, { title, body });
  }

  setSourceUse(id, use) {
    return axios.patch(`${this.url}/sources/${id}`, { use_for_magpie: use });
  }

  setPortalUse(slug, use) {
    return axios.put(`${this.url}/portals/${slug}`, { use_for_magpie: use });
  }

  answers() {
    return axios.get(`${this.url}/answers`);
  }

  // Answers right away; the search itself takes a few minutes.
  searchAnswers({ includeConversations }) {
    return axios.post(`${this.url}/answers/search`, {
      include_conversations: includeConversations,
    });
  }

  answerQuestion(id, answer, { test = false } = {}) {
    return axios.post(`${this.url}/answers/${id}/answer`, { answer, test });
  }

  skipQuestion(id) {
    return axios.post(`${this.url}/answers/${id}/skip`);
  }

  gaps(conversationId) {
    return axios.get(`${this.url}/gaps`, {
      params: { conversation_id: conversationId },
    });
  }

  dismissGap(conversationId, id) {
    return axios.post(`${this.url}/gaps/${id}/dismiss`, {
      conversation_id: conversationId,
    });
  }

  suggestAnswer(conversationId, id, { question, answer }) {
    return axios.post(`${this.url}/gaps/${id}/suggest`, {
      conversation_id: conversationId,
      question,
      answer,
    });
  }

  reportWrongAnswer(conversationId, messageId) {
    return axios.post(`${this.url}/gaps`, {
      conversation_id: conversationId,
      message_id: messageId,
    });
  }

  train() {
    return axios.get(`${this.url}/train`);
  }

  trainSection(section) {
    return axios.get(`${this.url}/train/${section}`);
  }

  // updatedAt is the draft's updated_at as it was loaded, so a save never overwrites someone else's.
  updateTrainSection(section, value, updatedAt) {
    return axios.put(`${this.url}/train/${section}`, {
      value,
      updated_at: updatedAt,
    });
  }

  // What Magpie reads about one contact, from the draft or the live customer data settings.
  previewCustomer(contactId, useDraft) {
    return axios.post(`${this.url}/train/customer_data/preview`, {
      contact_id: contactId,
      use_draft: useDraft,
    });
  }

  // The note names the version in the history.
  publishTrain(note = '') {
    return axios.post(`${this.url}/train/publish`, { note });
  }

  // Which steps of setting Magpie up are done.
  setup() {
    return axios.get(`${this.url}/setup`);
  }

  deploySummary() {
    return axios.get(`${this.url}/deploy`);
  }

  releases() {
    return axios.get(`${this.url}/releases`);
  }

  rollbackRelease(number) {
    return axios.post(`${this.url}/releases/${number}/rollback`);
  }

  // Send only what changes, such as { mode } or { max_replies }.
  updateInbox(inboxId, changes) {
    return axios.put(`${this.url}/inboxes/${inboxId}`, changes);
  }

  preview({ messages, customer, useDraft, contactId, channel = 'chat' }) {
    return axios.post(`${this.url}/preview`, {
      messages,
      customer,
      use_draft: useDraft,
      contact_id: contactId,
      channel,
    });
  }

  overview() {
    return axios.get(`${this.url}/overview`);
  }

  // How many AI requests and builds are left this month.
  aiUsage() {
    return axios.get(`${this.url}/change_sets/usage`);
  }

  changeSets() {
    return axios.get(`${this.url}/change_sets`);
  }

  changeSet(id) {
    return axios.get(`${this.url}/change_sets/${id}`);
  }

  // An answer from the team's own AI app: { note, changes }.
  pasteChangeSet(answer) {
    return axios.post(`${this.url}/change_sets/paste`, answer);
  }

  keepChangeSet(id) {
    return axios.post(`${this.url}/change_sets/${id}/keep`);
  }

  dropChangeSet(id) {
    return axios.post(`${this.url}/change_sets/${id}/drop`);
  }

  // Takes a kept set back out of the draft.
  undoChangeSet(id) {
    return axios.post(`${this.url}/change_sets/${id}/undo`);
  }

  // The value is the person's edited version; leave it out to keep the draft as it is.
  keepChange(id, { section, value }) {
    return axios.post(`${this.url}/changes/${id}/keep`, { section, value });
  }

  dropChange(id) {
    return axios.post(`${this.url}/changes/${id}/drop`);
  }

  // Ask and draft answer right away with a set Magpie is still working on.
  askAi({ request, page = null, turnId = null }) {
    return axios.post(`${this.url}/ask`, { request, page, turn_id: turnId });
  }

  draftWithAi(section, { instructions = '', includeConversations = false }) {
    return axios.post(`${this.url}/ai_drafts`, {
      section,
      instructions,
      include_conversations: includeConversations,
    });
  }

  // How far the one-button setup is, and the agent so far: { setup, answers, agent }.
  autoSetup() {
    return axios.get(`${this.url}/auto_setup`);
  }

  startSetup({ includeConversations }) {
    return axios.post(`${this.url}/auto_setup`, {
      include_conversations: includeConversations,
    });
  }

  // The refunds Magpie proposed in a conversation.
  actions(conversationId) {
    return axios.get(`${this.url}/actions`, {
      params: { conversation_id: conversationId },
    });
  }

  // decision: approve, reject, done, cancel or try_again.
  decideAction(id, decision, { conversationId, fingerprint, customerMessage }) {
    return axios.post(`${this.url}/actions/${id}/${decision}`, {
      conversation_id: conversationId,
      fingerprint,
      customer_message: customerMessage,
    });
  }

  mcpKeys() {
    return axios.get(`${this.url}/mcp_keys`);
  }

  createMcpKey(key) {
    return axios.post(`${this.url}/mcp_keys`, key);
  }

  revokeMcpKey(id) {
    return axios.delete(`${this.url}/mcp_keys/${id}`);
  }

  report(days) {
    return axios.get(`${this.url}/report`, { params: { days } });
  }

  // How much Magpie remembers about customers, across the account.
  memories() {
    return axios.get(`${this.url}/memories`);
  }

  clearMemories() {
    return axios.delete(`${this.url}/memories`);
  }
}

export default new AiAgentAPI();
