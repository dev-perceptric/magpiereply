/* global axios */
import ApiClient from './ApiClient';

// Phone agents: their training, numbers, calls and test calls. The chat agent is in aiAgent.js.
class VoiceAgentsAPI extends ApiClient {
  constructor() {
    super('ai_agent/voice', { accountScoped: true });
  }

  // { status, agents, numbers }. The status says whether this account can use voice.
  overview() {
    return axios.get(this.url);
  }

  // Voices, languages, models and limits, for the editor.
  editorOptions() {
    return axios.get(`${this.url}/options`);
  }

  agent(id) {
    return axios.get(`${this.url}/agents/${id}`);
  }

  // fromChat starts it with the chat agent's policies and procedures.
  createAgent({ name, job, timezone, fromChat = false }) {
    return axios.post(`${this.url}/agents`, {
      name,
      job,
      timezone,
      from_chat: fromChat,
    });
  }

  // updatedAt is the draft's as it was loaded, so a save never overwrites someone else's.
  saveAgent(id, { draft, updatedAt }) {
    return axios.put(`${this.url}/agents/${id}`, {
      draft,
      updated_at: updatedAt,
    });
  }

  deleteAgent(id) {
    return axios.delete(`${this.url}/agents/${id}`);
  }

  publishAgent(id) {
    return axios.post(`${this.url}/agents/${id}/publish`);
  }

  // Answers with a WebSocket address and a token that works for one call.
  startTest(id) {
    return axios.post(`${this.url}/agents/${id}/tests`);
  }

  endTest(id, callId, seconds) {
    return axios.post(`${this.url}/agents/${id}/tests/${callId}/end`, {
      seconds,
    });
  }

  calls({ agentId, before }) {
    return axios.get(`${this.url}/calls`, {
      params: { agent_id: agentId, before },
    });
  }

  call(id) {
    return axios.get(`${this.url}/calls/${id}`);
  }

  addNumber(label) {
    return axios.post(`${this.url}/numbers`, { label });
  }

  addTwilioNumber({ label, number, accountSid, keySid, keySecret, region }) {
    return axios.post(`${this.url}/numbers`, {
      label,
      number,
      account_sid: accountSid,
      api_key_sid: keySid,
      api_key_secret: keySecret,
      region,
    });
  }

  // agentId null stops the number from answering.
  assignNumber(id, agentId) {
    return axios.put(`${this.url}/numbers/${id}`, { agent_id: agentId });
  }

  releaseNumber(id) {
    return axios.delete(`${this.url}/numbers/${id}`);
  }

  // Adds one answer to what these agents know. They use it from the next call on.
  teach({ title, body, voiceAgentIds, gapId }) {
    return axios.post(`${this.url}/teach`, {
      title,
      body,
      voice_agent_ids: voiceAgentIds,
      ...(gapId ? { gap_id: gapId } : {}),
    });
  }
}

export default new VoiceAgentsAPI();
