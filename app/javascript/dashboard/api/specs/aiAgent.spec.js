import aiAgentAPI from '../aiAgent';
import ApiClient from '../ApiClient';

describe('#AiAgentAPI', () => {
  it('creates correct instance', () => {
    expect(aiAgentAPI).toBeInstanceOf(ApiClient);
    expect(aiAgentAPI).toHaveProperty('show');
    expect(aiAgentAPI).toHaveProperty('update');
  });

  describe('API calls', () => {
    const originalAxios = window.axios;
    const axiosMock = {
      get: vi.fn(() => Promise.resolve()),
      patch: vi.fn(() => Promise.resolve()),
    };

    beforeEach(() => {
      window.axios = axiosMock;
    });

    afterEach(() => {
      window.axios = originalAxios;
    });

    it('#show', () => {
      aiAgentAPI.show();
      expect(axiosMock.get).toHaveBeenCalledWith('/api/v1/ai_agent');
    });

    it('#update', () => {
      aiAgentAPI.update({ enabled: true, inboxIds: [1, 2] });
      expect(axiosMock.patch).toHaveBeenCalledWith('/api/v1/ai_agent', {
        ai_agent: { enabled: true, mode: 'draft', inbox_ids: [1, 2] },
      });
    });
  });

  it('reads traces page by page', () => {
    const axiosMock = { get: vi.fn(() => Promise.resolve()) };
    const originalAxios = window.axios;
    window.axios = axiosMock;
    aiAgentAPI.runs(40);
    expect(axiosMock.get).toHaveBeenCalledWith('/api/v1/ai_agent/runs', {
      params: { before: 40 },
    });
    window.axios = originalAxios;
  });

  describe('shell calls', () => {
    const originalAxios = window.axios;
    const axiosMock = {
      get: vi.fn(() => Promise.resolve()),
      post: vi.fn(() => Promise.resolve()),
      put: vi.fn(() => Promise.resolve()),
    };

    beforeEach(() => {
      window.axios = axiosMock;
      vi.clearAllMocks();
    });

    afterEach(() => {
      window.axios = originalAxios;
    });

    it('#sessions', () => {
      aiAgentAPI.sessions({ outcome: 'open', min_cost: 1 });
      expect(axiosMock.get).toHaveBeenCalledWith('/api/v1/ai_agent/sessions', {
        params: { outcome: 'open', min_cost: 1 },
      });
    });

    it('#session', () => {
      aiAgentAPI.session(12);
      expect(axiosMock.get).toHaveBeenCalledWith(
        '/api/v1/ai_agent/sessions/12'
      );
    });

    it('#spend', () => {
      aiAgentAPI.spend(90);
      expect(axiosMock.get).toHaveBeenCalledWith('/api/v1/ai_agent/spend', {
        params: { days: 90 },
      });
    });

    it('#setCaps', () => {
      aiAgentAPI.setCaps({ monthlyCapUsd: 50, conversationCapUsd: null });
      expect(axiosMock.put).toHaveBeenCalledWith('/api/v1/ai_agent/caps', {
        monthly_cap_usd: 50,
        conversation_cap_usd: null,
      });
    });

    it('#setup', () => {
      aiAgentAPI.setup();
      expect(axiosMock.get).toHaveBeenCalledWith('/api/v1/ai_agent/setup');
    });

    it('#deploySummary', () => {
      aiAgentAPI.deploySummary();
      expect(axiosMock.get).toHaveBeenCalledWith('/api/v1/ai_agent/deploy');
    });

    it('#releases', () => {
      aiAgentAPI.releases();
      expect(axiosMock.get).toHaveBeenCalledWith('/api/v1/ai_agent/releases');
    });

    it('#rollbackRelease', () => {
      aiAgentAPI.rollbackRelease(3);
      expect(axiosMock.post).toHaveBeenCalledWith(
        '/api/v1/ai_agent/releases/3/rollback'
      );
    });

    it('#publishTrain sends the note, empty by default', () => {
      aiAgentAPI.publishTrain();
      expect(axiosMock.post).toHaveBeenCalledWith(
        '/api/v1/ai_agent/train/publish',
        { note: '' }
      );
      aiAgentAPI.publishTrain('New tone');
      expect(axiosMock.post).toHaveBeenLastCalledWith(
        '/api/v1/ai_agent/train/publish',
        { note: 'New tone' }
      );
    });
  });

  describe('AI drafting calls', () => {
    const originalAxios = window.axios;
    const axiosMock = { get: vi.fn(), post: vi.fn(), delete: vi.fn() };
    const base = '/api/v1/ai_agent';

    beforeEach(() => {
      window.axios = axiosMock;
      vi.clearAllMocks();
    });

    afterEach(() => {
      window.axios = originalAxios;
    });

    it('reads usage, sets and keys', () => {
      aiAgentAPI.aiUsage();
      aiAgentAPI.changeSets();
      aiAgentAPI.changeSet(7);
      aiAgentAPI.mcpKeys();
      expect(axiosMock.get.mock.calls).toEqual([
        [`${base}/change_sets/usage`],
        [`${base}/change_sets`],
        [`${base}/change_sets/7`],
        [`${base}/mcp_keys`],
      ]);
    });

    it('keeps and drops', () => {
      aiAgentAPI.keepChangeSet(7);
      aiAgentAPI.dropChangeSet(7);
      aiAgentAPI.keepChange(3, { section: 'glossary', value: { term: 'VIP' } });
      aiAgentAPI.dropChange(3);
      expect(axiosMock.post.mock.calls).toEqual([
        [`${base}/change_sets/7/keep`],
        [`${base}/change_sets/7/drop`],
        [
          `${base}/changes/3/keep`,
          { section: 'glossary', value: { term: 'VIP' } },
        ],
        [`${base}/changes/3/drop`],
      ]);
    });

    it('asks, drafts and builds', () => {
      aiAgentAPI.askAi({ request: 'Shorter', page: 'guidance', turnId: 9 });
      aiAgentAPI.draftWithAi('glossary', {
        instructions: 'Product names',
        includeConversations: true,
      });
      aiAgentAPI.startSetup({ includeConversations: false });
      expect(axiosMock.post.mock.calls).toEqual([
        [`${base}/ask`, { request: 'Shorter', page: 'guidance', turn_id: 9 }],
        [
          `${base}/ai_drafts`,
          {
            section: 'glossary',
            instructions: 'Product names',
            include_conversations: true,
          },
        ],
        [`${base}/auto_setup`, { include_conversations: false }],
      ]);
    });

    it('lists refunds and sends decisions', () => {
      aiAgentAPI.actions(55);
      aiAgentAPI.decideAction(7, 'approve', {
        conversationId: 55,
        fingerprint: 'abc',
        customerMessage: 'On its way.',
      });
      expect(axiosMock.get).toHaveBeenCalledWith(`${base}/actions`, {
        params: { conversation_id: 55 },
      });
      expect(axiosMock.post).toHaveBeenCalledWith(`${base}/actions/7/approve`, {
        conversation_id: 55,
        fingerprint: 'abc',
        customer_message: 'On its way.',
      });
    });

    it('makes and revokes keys', () => {
      aiAgentAPI.createMcpKey({
        name: 'Claude Code',
        days: 30,
        access: 'read',
      });
      aiAgentAPI.revokeMcpKey(4);
      expect(axiosMock.post).toHaveBeenCalledWith(`${base}/mcp_keys`, {
        name: 'Claude Code',
        days: 30,
        access: 'read',
      });
      expect(axiosMock.delete).toHaveBeenCalledWith(`${base}/mcp_keys/4`);
    });
  });
});
