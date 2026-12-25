import { frontendURL } from '../../../helper/URLHelper';
import voiceAgentsAPI from 'dashboard/api/voiceAgents';
import VoiceLayout from './VoiceLayout.vue';
import VoiceAgent from './pages/voice/VoiceAgent.vue';
import VoiceLibrary from './pages/voice/VoiceLibrary.vue';
import VoiceLanguages from './pages/voice/VoiceLanguages.vue';
import VoiceContent from './pages/voice/VoiceContent.vue';
import VoiceProcedures from './pages/voice/VoiceProcedures.vue';
import VoiceConnectors from './pages/voice/VoiceConnectors.vue';
import VoiceTransfers from './pages/voice/VoiceTransfers.vue';
import VoiceSettings from './pages/voice/VoiceSettings.vue';
import VoiceNumbers from './pages/voice/VoiceNumbers.vue';
import VoiceCalls from './pages/voice/VoiceCalls.vue';
import VoiceCall from './pages/voice/VoiceCall.vue';

const meta = { permissions: ['administrator'] };
const page = (path, name, component) => ({
  path,
  name: `ai_agent_voice_${name}`,
  component,
  meta,
});

export const voiceRoutes = [
  // A call's note in the inbox knows the call, not its agent.
  {
    path: frontendURL('accounts/:accountId/ai-agent/calls/:callId(\\d+)'),
    name: 'ai_agent_voice_call_link',
    component: VoiceCall,
    meta,
    beforeEnter: async ({ params }) => {
      try {
        const { data } = await voiceAgentsAPI.call(params.callId);
        return {
          name: 'ai_agent_voice_call',
          params: { ...params, agentId: data.call.agent_id },
        };
      } catch {
        return {
          name: 'ai_agent_agents',
          params: { accountId: params.accountId },
        };
      }
    },
  },
  {
    path: frontendURL('accounts/:accountId/ai-agent/voice/:agentId(\\d+)'),
    component: VoiceLayout,
    meta,
    children: [
      page('', 'agent', VoiceAgent),
      page('voice', 'library', VoiceLibrary),
      page('languages', 'languages', VoiceLanguages),
      page('content', 'content', VoiceContent),
      page('procedures', 'procedures', VoiceProcedures),
      page('connectors', 'connectors', VoiceConnectors),
      page('transfers', 'transfers', VoiceTransfers),
      page('settings', 'settings', VoiceSettings),
      page('numbers', 'numbers', VoiceNumbers),
      page('calls', 'calls', VoiceCalls),
      page('calls/:callId(\\d+)', 'call', VoiceCall),
    ],
  },
];
