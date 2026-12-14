import { frontendURL } from '../../../helper/URLHelper';
import AgentLayout from './AgentLayout.vue';
import Knowledge from './pages/Knowledge.vue';
import Behavior from './pages/Behavior.vue';
import Tests from './pages/Tests.vue';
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
        redirect: { name: 'ai_agent_knowledge' },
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
      { path: 'traces', name: 'ai_agent_traces', component: Traces, meta },
    ],
  },
];
