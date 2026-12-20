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

    it('#itemStats', () => {
      aiAgentAPI.itemStats('guidelines');
      expect(axiosMock.get).toHaveBeenCalledWith(
        '/api/v1/ai_agent/stats/guidelines'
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
});
