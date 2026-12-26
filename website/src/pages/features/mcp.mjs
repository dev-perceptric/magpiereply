import { LINKS } from '../../layout.mjs';
import { cta, faq, features, hero, links, split, stage } from '../../sections.mjs';
import * as A from '../product/_agent-visuals.mjs';
import { term } from '../product/_visuals.mjs';

const connect = term(
  [
    '<span class="c"># connect Claude Code to Magpie</span>',
    '<span class="p">$</span> claude mcp add --transport http magpie \\',
    '  https://agent.magpiereply.com/mcp \\',
    '  --header "Authorization: Bearer $MAGPIE_KEY"',
    '',
    '<span class="p">&gt;</span> Our returns window is now 60 days.',
    '  Update Magpie and check nothing clashes.',
    '<span class="g">✓ 2 changes suggested, ready for review</span>',
  ].join('\n'),
  'your AI app',
);

export default {
  path: '/features/mcp/',
  title: 'MCP server',
  description: 'Connect Claude or another AI app to MagpieReply. It can read your agent setup and suggest changes, and nothing goes live until a person publishes it.',
  sections: [
    hero({
      layout: 'split',
      crumbs: [['Home', '/'], ['Product'], ['Magpie', '/ai-agent/'], ['MCP']],
      state: 'beta',
      title: "Update Magpie's training <em>from another AI app</em>",
      lead: 'MCP is a standard way for AI apps to connect to other tools. Connect yours to MagpieReply, tell it what changed in your business, and it drafts the update for you.',
      ctas: [['Get started', LINKS.SIGNUP], ['Read about security', '/security/', 'link']],
      note: ['Suggests only', 'A person publishes', 'Revoke any time'],
      visual: stage({ tone: 'feathers', content: connect }),
    }),
    split({
      id: 'review',
      title: 'Your team reviews <em>each suggested change</em>',
      lead: "Every change lands on a review page with the reason beside it. Keep the good ones, edit the close ones and drop the rest.",
      ticks: [
        '<b>Up to 50 changes at once,</b> each one reviewed on its own',
        '<b>Clashes are pointed out,</b> like two answers about the same rule',
        '<b>Nothing goes live</b> until an admin presses Publish',
      ],
      visual: stage({
        tone: 'mint',
        content: A.reviewCard({ from: 'Connected AI app', changes: [['Change', 'Returns window', 'Returns are free within 60 days, up from 30.'], ['Change', 'Return request', 'The first step now checks for 60 days.']] }),
      }),
    }),
    features({
      id: 'tools',
      cols: 2,
      title: 'What your AI app <em>can do</em>',
      lead: 'The list is short on purpose, so you always know what a connected app can reach.',
      items: [
        { icon: 'eye', title: 'Read the setup', text: 'The answers, tone, rules, procedures and test questions, both your draft and what is live.' },
        { icon: 'file', title: 'Suggest changes', text: 'Add, update or remove an item, with a reason you can read before you decide.' },
        { icon: 'list', title: 'Check past suggestions', text: 'The 20 newest sets, and what you kept or dropped.' },
        { icon: 'dollar', title: 'See the spending', text: "What Magpie has used this month, and your monthly limit." },
      ],
    }),
    split({
      flip: true,
      id: 'keys',
      title: 'Give each app its own key, <em>and remove it at any time</em>',
      lead: "Give every app its own key with a name you'll recognize. If a laptop goes missing or a teammate leaves, revoke that key and the others keep working.",
      ticks: [
        '<b>Up to 5 active keys</b> for a team',
        '<b>Shown once,</b> when you create it',
        '<b>Last used date</b> on each one, so an old key is easy to spot',
        "<b>Customer chats stay out of reach,</b> because no key can read them",
      ],
      visual: stage({ content: A.appKeyCard() }),
    }),
    links({
      title: 'More in <em>MagpieReply</em>',
      items: [
        { href: '/features/procedures/', icon: 'list', title: 'Procedures', text: 'The steps Magpie follows for a task.' },
        { href: '/integrations/', icon: 'plug', title: 'Integrations', text: 'The apps Magpie looks things up in.' },
        { href: '/security/', icon: 'shield', title: 'Security', text: "How each team's data stays apart." },
      ],
    }),
    faq({
      title: 'Questions about <em>MCP</em>',
      items: [
        ['Which AI apps work?', 'Any app that can connect to a remote MCP server with a key, such as Claude Code.'],
        ['Can the AI app publish changes by itself?', "No. There isn't a way for it to publish, so a person always has the last word."],
        ['Can it read our customer conversations?', 'No. It sees how Magpie is set up, along with your monthly spending.'],
        ['Do we need this to use Magpie?', "Not at all. Everything here can be done in the dashboard too. It's handy if you already spend your day in an AI app."],
      ],
    }),
    cta({ title: 'Connect <em>your AI app</em>', lead: 'Create a key, connect your AI app and tell it what changed.' }),
  ],
};
