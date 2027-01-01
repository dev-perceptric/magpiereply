import store from 'dashboard/store';
import { frontendURL } from '../../../helper/URLHelper';
import { groupsFor } from './constants/channelGroups';
import AgentLayout from './AgentLayout.vue';
import GetStarted from './pages/GetStarted.vue';
import Agent from './pages/Agent.vue';
import Tools from './pages/Tools.vue';
import Overview from './pages/Overview.vue';
import Content from './pages/Content.vue';
import Connector from './pages/Connector.vue';
import ConnectorApp from './pages/ConnectorApp.vue';
import Connectors from './pages/Connectors.vue';
import Answers from './pages/Answers.vue';
import Data from './pages/Data.vue';
import Guidance from './pages/Guidance.vue';
import Observations from './pages/Observations.vue';
import SavedReplies from './pages/SavedReplies.vue';
import Glossary from './pages/Glossary.vue';
import Attributes from './pages/Attributes.vue';
import Escalation from './pages/Escalation.vue';
import Procedures from './pages/Procedures.vue';
import Procedure from './pages/Procedure.vue';
import Tests from './pages/Tests.vue';
import Versions from './pages/Versions.vue';
import Deploy from './pages/Deploy.vue';
import Performance from './pages/Performance.vue';
import Sessions from './pages/Sessions.vue';
import Session from './pages/Session.vue';
import Spend from './pages/Spend.vue';
import Review from './pages/Review.vue';
import TrainWithAi from './pages/TrainWithAi.vue';
import SetupWizard from './pages/SetupWizard.vue';
import Agents from './pages/Agents.vue';
import Playground from './pages/Playground.vue';
import { voiceRoutes } from './voice.routes';

const meta = { permissions: ['administrator'] };

export const routes = [
  // Outside AgentLayout, so the wizard has the whole panel to itself.
  {
    path: frontendURL('accounts/:accountId/ai-agent/setup/:step?'),
    name: 'ai_agent_setup',
    component: SetupWizard,
    meta,
  },
  {
    path: frontendURL('accounts/:accountId/ai-agent/agents'),
    name: 'ai_agent_agents',
    component: Agents,
    meta,
  },
  ...voiceRoutes,
  {
    path: frontendURL('accounts/:accountId/ai-agent'),
    component: AgentLayout,
    meta,
    children: [
      {
        path: '',
        name: 'ai_agent_get_started',
        component: GetStarted,
        meta,
      },
      { path: 'agent', name: 'ai_agent_agent', component: Agent, meta },
      {
        path: 'overview',
        name: 'ai_agent_overview',
        component: Overview,
        meta,
      },
      {
        path: 'train-with-ai',
        name: 'ai_agent_train_with_ai',
        component: TrainWithAi,
        meta,
      },
      { path: 'content', name: 'ai_agent_content', component: Content, meta },
      { path: 'answers', name: 'ai_agent_answers', component: Answers, meta },
      {
        path: 'data',
        name: 'ai_agent_data',
        component: Data,
        meta,
        // Connectors was a tab here; a sign-in under way can still return to it.
        beforeEnter: ({ params, query: { tab, ...query } }) =>
          tab === 'connectors'
            ? { name: 'ai_agent_connectors', params, query }
            : true,
      },
      {
        path: 'connectors',
        name: 'ai_agent_connectors',
        component: Connectors,
        meta,
      },
      {
        path: 'connectors/apps/:provider',
        name: 'ai_agent_connector_app',
        component: ConnectorApp,
        props: true,
        meta,
      },
      {
        path: 'connectors/new',
        name: 'ai_agent_connector_new',
        component: Connector,
        meta,
      },
      {
        path: 'connectors/:connectorId(\\d+)',
        name: 'ai_agent_connector',
        component: Connector,
        props: true,
        meta,
      },
      {
        path: 'guidance',
        name: 'ai_agent_guidance',
        component: Guidance,
        meta,
      },
      {
        path: 'observations',
        name: 'ai_agent_observations',
        component: Observations,
        meta,
      },
      {
        path: 'saved-replies',
        name: 'ai_agent_saved_replies',
        component: SavedReplies,
        meta,
      },
      {
        path: 'glossary',
        name: 'ai_agent_glossary',
        component: Glossary,
        meta,
      },
      { path: 'tools', name: 'ai_agent_tools', component: Tools, meta },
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
        path: 'playground',
        name: 'ai_agent_playground',
        component: Playground,
        meta,
      },
      {
        path: 'deploy/:channel',
        name: 'ai_agent_deploy',
        component: Deploy,
        meta,
      },
      {
        path: 'versions',
        name: 'ai_agent_versions',
        component: Versions,
        meta,
      },
      {
        path: 'performance',
        name: 'ai_agent_performance',
        component: Performance,
        meta,
      },
      {
        path: 'sessions',
        name: 'ai_agent_sessions',
        component: Sessions,
        meta,
      },
      {
        path: 'sessions/:conversationId',
        name: 'ai_agent_session',
        component: Session,
        meta,
      },
      { path: 'spend', name: 'ai_agent_spend', component: Spend, meta },
      {
        path: 'review/:setId',
        name: 'ai_agent_review',
        component: Review,
        props: true,
        meta,
      },
      {
        path: 'traces',
        name: 'ai_agent_traces',
        redirect: to => ({ name: 'ai_agent_sessions', params: to.params }),
      },
      // The old pages moved; bookmarks and links keep working.
      {
        path: 'channels',
        name: 'ai_agent_channels',
        // The inbox list may not have loaded yet on a refresh or a bookmark.
        beforeEnter: async to => {
          if (!store.getters['inboxes/getInboxes'].length) {
            await store.dispatch('inboxes/get');
          }
          const [first] = groupsFor(store.getters['inboxes/getInboxes']);
          return first
            ? {
                name: 'ai_agent_deploy',
                params: { ...to.params, channel: first.key },
              }
            : { name: 'ai_agent_get_started', params: to.params };
        },
        component: GetStarted,
      },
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
