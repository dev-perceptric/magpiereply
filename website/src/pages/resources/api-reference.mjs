import { cta, hero } from '../../sections.mjs';
import { apiGroups } from './_api.mjs';
import { code, docs, DOCS_ASSETS } from './_docs.mjs';

const basics = `<p>Every address below starts with <code>https://app.magpiereply.com</code>. Send your access token in the <code>Authorization</code> header, and send bodies as JSON unless an endpoint says it takes a form.</p>
${code('curl https://app.magpiereply.com/api/v1/profile \\\n  -H "Authorization: Bearer YOUR_TOKEN"', 'Your first request')}
<p>Most addresses need your account ID. You'll find it in the <code>accounts</code> list that this first request sends back. If you're new here, the <a href="/developers/">developer guide</a> walks you through it.</p>`;

export default {
  path: '/developers/api/',
  title: 'API reference',
  description: 'Every MagpieReply API endpoint your team can use, with its fields and answers: conversations, messages, contacts, inboxes, reports, webhooks and more.',
  ...DOCS_ASSETS,
  sections: [
    hero({
      crumbs: [['Home', '/'], ['Developers', '/developers/'], ['API reference']],
      title: 'API <em>reference</em>',
      lead: 'Look up any endpoint, which is an address your code can call, with the fields it takes and the answers it can send back.',
      ctas: [['Read the developer guide', '/developers/'], ['Ask a question', '/contact/', 'link']],
    }),
    docs([{ id: 'basics', title: 'Basics', html: basics }, ...apiGroups], 'On this page'),
    cta({
      title: 'Try the API <em>with your own account</em>',
      lead: 'Sign up, copy your access token and send your first request. If something looks off, write to us and we’ll help you sort it out.',
    }),
  ],
};
