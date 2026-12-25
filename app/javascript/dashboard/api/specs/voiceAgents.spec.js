import voiceAgentsAPI from '../voiceAgents';

describe('#VoiceAgentsAPI', () => {
  const originalAxios = window.axios;
  const axiosMock = { get: vi.fn(() => Promise.resolve()) };
  const url = '/api/v1/ai_agent/voice';

  beforeEach(() => {
    window.axios = axiosMock;
  });
  afterEach(() => {
    window.axios = originalAxios;
  });

  // The base class keeps its own settings on the instance, so a method with the same name can't be called.
  it('reads each part of voice from its own address', () => {
    voiceAgentsAPI.overview();
    voiceAgentsAPI.editorOptions();
    voiceAgentsAPI.agent(3);
    voiceAgentsAPI.call(9);
    expect(axiosMock.get.mock.calls.map(([address]) => address)).toEqual([
      url,
      `${url}/options`,
      `${url}/agents/3`,
      `${url}/calls/9`,
    ]);
  });
});
