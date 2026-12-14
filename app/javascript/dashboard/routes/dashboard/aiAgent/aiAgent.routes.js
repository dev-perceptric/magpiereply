import { frontendURL } from '../../../helper/URLHelper';
import AgentLayout from './AgentLayout.vue';
import Overview from './pages/Overview.vue';
import Knowledge from './pages/Knowledge.vue';
import Behavior from './pages/Behavior.vue';
import Tests from './pages/Tests.vue';
import Channels from './pages/Channels.vue';
import Performance from './pages/Performance.vue';
import Traces from './pages/Traces.vue';

const meta = { permissions: ['administrator'] };

export const routes = [
  {
    path: frontendURL('accounts/:accountId/ai-agent'),
    component: AgentLayout,
    meta,
    children: [
      {
        path: '',
        name: 'ai_agent_overview',
        component: Overview,
        meta,
      },
      {
        path: 'knowledge',
        name: 'ai_agent_knowledge',
        component: Knowledge,
        meta,
      },
      {
        path: 'behavior',
        name: 'ai_agent_behavior',
        component: Behavior,
        meta,
      },
      { path: 'tests', name: 'ai_agent_tests', component: Tests, meta },
      {
        path: 'channels',
        name: 'ai_agent_channels',
        component: Channels,
        meta,
      },
      {
        path: 'performance',
        name: 'ai_agent_performance',
        component: Performance,
        meta,
      },
      { path: 'traces', name: 'ai_agent_traces', component: Traces, meta },
    ],
  },
];
