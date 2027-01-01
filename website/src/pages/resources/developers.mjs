import { LINKS } from '../../layout.mjs';
import { cta, hero, stage } from '../../sections.mjs';
import { term } from '../product/_visuals.mjs';
import { code, docs, DOCS_ASSETS } from './_docs.mjs';

const firstRequest = term(
  [
    '<span class="c"># who am I, and which account is mine?</span>',
    '<span class="p">$</span> curl https://app.magpiereply.com/api/v1/profile \\',
    '  -H "Authorization: Bearer $TOKEN"',
    '',
    '{ "name": "Maya Chen",',
    '<span class="g">  "accounts": [{ "id": 42, "role": "administrator" }] }</span>',
  ].join('\n'),
  'your terminal',
);

const SNIPPET = `<script>
  (function(d,t) {
    var BASE_URL="https://app.magpiereply.com";
    var g=d.createElement(t),s=d.getElementsByTagName(t)[0];
    g.src=BASE_URL+"/packs/js/sdk.js";
    g.async = true;
    s.parentNode.insertBefore(g,s);
    g.onload=function(){
      window.magpieReplySDK.run({
        websiteToken: 'YOUR_WEBSITE_TOKEN',
        baseUrl: BASE_URL
      })
    }
  })(document,"script");
</script>`;

const WEBHOOK_CHECK = `import { createHmac, timingSafeEqual } from 'node:crypto';

// rawBody is the request's text, before you parse it as JSON.
export function isFromMagpieReply(headers, rawBody, secret) {
  const timestamp = headers['x-chatwoot-timestamp'];
  const hash = createHmac('sha256', secret)
    .update(\`\${timestamp}.\${rawBody}\`)
    .digest('hex');
  const expected = Buffer.from(\`sha256=\${hash}\`);
  const received = Buffer.from(headers['x-chatwoot-signature'] ?? '');
  return expected.length === received.length
    && timingSafeEqual(expected, received);
}`;

const EVENTS = ['conversation_created', 'conversation_updated', 'conversation_status_changed', 'conversation_typing_on', 'conversation_typing_off', 'message_created', 'message_updated', 'contact_created', 'contact_updated', 'inbox_created', 'inbox_updated', 'webwidget_triggered'];

const guide = [
  {
    id: 'token',
    title: 'Get your access token',
    html: `<p>An access token is a long password for your code. In MagpieReply, open your profile menu, choose <b>Profile settings</b> and scroll to <b>Access token</b>, where you can copy it.</p>
<p>The token can do anything you can do in the app, so it's safest to keep it on your server and out of your website's code. If it ever gets out, press Reset on the same page and the old one stops working.</p>`,
  },
  {
    id: 'first-request',
    title: 'Send your first request',
    html: `<p>Start by asking for your own profile. It's a safe first call, because it only reads, and its answer includes the account ID that most other calls need.</p>
${code('curl https://app.magpiereply.com/api/v1/profile \\\n  -H "Authorization: Bearer YOUR_TOKEN"', 'Read your profile')}
<p>Look for <code>accounts</code> in the answer and note the <code>id</code>. The answer also holds your token, so try not to paste the whole thing into a chat or a ticket.</p>`,
  },
  {
    id: 'reply',
    title: 'Reply to a conversation',
    html: `<p>Next, send a message. The conversation's number is at the end of its address when you open it in the inbox. This example writes a private note, which only your team can see, so you can test it without a customer noticing.</p>
${code(`curl -X POST \\
  https://app.magpiereply.com/api/v1/accounts/ACCOUNT_ID/conversations/CONVERSATION_ID/messages \\
  -H "Authorization: Bearer YOUR_TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{ "content": "Hello from the API", "private": true }'`, 'Add a private note')}
<p>When you're ready to write to the customer, set <code>private</code> to <code>false</code>.</p>`,
  },
  {
    id: 'website-chat',
    title: 'Add the chat to your site',
    html: `<p>Paste this code on every page, right before the closing <code>&lt;/body&gt;</code> tag. Your inbox's settings show the same code with your own website token filled in, so it's easiest to copy it from there.</p>
${code(SNIPPET, 'Website chat')}
<p>Once the chat has loaded, your page can talk to it. For example, you can open it from your own button, or tell it who's signed in:</p>
${code(`window.addEventListener('magpiereply:ready', () => {
  window.$magpieReply.setUser('customer-1042', {
    name: 'Maya Chen',
    email: 'maya@example.com',
    identifier_hash: 'HASH_FROM_YOUR_SERVER',
  });
});

// From your own button:
window.$magpieReply.toggle('open');`, 'Tell the chat who is signed in')}
<p>The hash proves that the customer is who your page says they are. Make it on your server with HMAC-SHA256, a standard way to sign text, using the customer's identifier and the secret key under <b>Identity validation</b> in the inbox's settings. That key needs to stay on your server, since anyone who has it could pose as your customers.</p>`,
  },
  {
    id: 'webhooks',
    title: 'Hear about new events',
    html: `<p>A webhook is a message our server sends to yours when something happens, so you don't have to keep asking. To add one, open <b>Settings</b>, then <b>Integrations</b>, then <b>Webhooks</b>, and pick the events you care about:</p>
<ul class="events">${EVENTS.map(event => `<li><code>${event}</code></li>`).join('')}</ul>
<p>Each webhook has its own secret, and we use it to sign every delivery. It's worth checking that signature, because your address is open to the internet and anyone could send to it. The headers are <code>X-Chatwoot-Signature</code>, <code>X-Chatwoot-Timestamp</code> and <code>X-Chatwoot-Delivery</code>. They carry that name because MagpieReply is built on Chatwoot's open source inbox.</p>
${code(WEBHOOK_CHECK, 'Check the signature in Node.js')}
<p>A common slip is signing the JSON after your framework has parsed it. Even one different space changes the result, so use the raw text of the request.</p>`,
  },
  {
    id: 'ai-app',
    title: 'Connect an AI app',
    html: `<p>MCP is a standard way for AI apps to connect to other tools. With it, Claude or another app can read how your Magpie is set up and suggest changes. It can't read your customers' chats, and nothing goes live until a person publishes it.</p>
<p>In MagpieReply, open <b>AI Agent</b>, then <b>Agent</b>, and create a key under <b>Connect an AI app</b>. You'll see the key once, so save it somewhere safe. This is how you'd add it to Claude Code:</p>
${code('claude mcp add --transport http magpie \\\n  https://agent.magpiereply.com/mcp \\\n  --header "Authorization: Bearer $MAGPIE_KEY"', 'Connect Claude Code')}
<p>There's more about what a connected app can do on the <a href="/features/mcp/">MCP page</a>.</p>`,
  },
  {
    id: 'reference',
    title: 'Look up the rest',
    html: `<p>The <a href="/developers/api/">API reference</a> lists every endpoint with its fields and answers. If you can't find what you need, <a href="/contact/">tell us what you're building</a>, and we'll point you to the right place.</p>`,
  },
];

export default {
  path: '/developers/',
  title: 'Developers',
  description: 'Get an access token, send your first MagpieReply API request, add the chat to your site, check webhooks and connect an AI app. With code you can copy.',
  ...DOCS_ASSETS,
  sections: [
    hero({
      layout: 'split',
      crumbs: [['Home', '/'], ['Resources'], ['Developers']],
      title: 'Build with the <em>MagpieReply API</em>',
      lead: 'Send and read messages from your own code, add the chat to your site, and hear about new events. You can copy every example on this page.',
      ctas: [['Open the API reference', '/developers/api/'], ['Get started', LINKS.SIGNUP, 'link']],
      visual: stage({ tone: 'feathers', content: firstRequest }),
    }),
    docs(guide, 'On this page'),
    cta({
      title: 'Get your token <em>and try it</em>',
      lead: 'Sign up, copy your token from your profile settings, and ask for your own profile. It takes one request to see that everything works.',
    }),
  ],
};
