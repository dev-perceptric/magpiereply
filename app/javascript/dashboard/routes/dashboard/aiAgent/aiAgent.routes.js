import { frontendURL } from '../../../helper/URLHelper';
import AgentLayout from './AgentLayout.vue';
import Overview from './pages/Overview.vue';
import Content from './pages/Content.vue';
import Data from './pages/Data.vue';
import Guidance from './pages/Guidance.vue';
import Attributes from './pages/Attributes.vue';
import Escalation from './pages/Escalation.vue';
import Procedures from './pages/Procedures.vue';
import Procedure from './pages/Procedure.vue';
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
      { path: 'content', name: 'ai_agent_content', component: Content, meta },
      { path: 'data', name: 'ai_agent_data', component: Data, meta },
      {
        path: 'guidance',
        name: 'ai_agent_guidance',
        component: Guidance,
        meta,
      },
      {
        path: 'attributes',
        name: 'ai_agent_attributes',
        component: Attributes,
        meta,
      },
      {
        path: 'escalation',
        name: 'ai_agent_escalation',
        component: Escalation,
        meta,
      },
      {
        path: 'procedures',
        name: 'ai_agent_procedures',
        component: Procedures,
        meta,
      },
      {
        path: 'procedures/:procedureId',
        name: 'ai_agent_procedure',
        component: Procedure,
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
      // The old pages moved; bookmarks and links keep working.
      {
        path: 'knowledge',
        redirect: to => ({ name: 'ai_agent_content', query: to.query }),
      },
      {
        path: 'behavior',
        redirect: to => ({ name: 'ai_agent_guidance', query: to.query }),
      },
    ],
  },
];
