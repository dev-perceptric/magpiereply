import { logo } from '../../kit.mjs';
import { LINKS } from '../../layout.mjs';
import { bento, compare, cta, faq, hero, links, pair, split, stage, stats, steps } from '../../sections.mjs';
import * as V from '../../visuals.mjs';
import * as P from './_visuals.mjs';

const GITHUB = 'https://github.com/dev-perceptric/magpiereply';
const COMPOSE = 'docker-compose.production.yaml';

const installAll = P.term(
  `<span class="c"># get the code</span>\n<span class="p">$</span> git clone github.com/dev-perceptric/magpiereply\n<span class="p">$</span> cd magpiereply\n<span class="c"># set your secrets, prepare the database</span>\n<span class="p">$</span> cp .env.example .env\n<span class="p">$</span> docker compose -f ${COMPOSE} \\\n    run --rm rails bundle exec \\\n    rails db:magpiereply_prepare\n<span class="c"># start it</span>\n<span class="p">$</span> docker compose -f ${COMPOSE} up -d\n<span class="g">✓</span> web, worker, postgres, redis started`,
  'magpiereply — zsh',
);

const runLocally = P.term(
  '<span class="p">$</span> cp .env.example .env\n<span class="p">$</span> bundle install &amp;&amp; pnpm install\n<span class="p">$</span> bundle exec rails \\\n    db:magpiereply_prepare\n<span class="p">$</span> pnpm dev\n<span class="c"># open http://localhost:3000</span>\n<span class="c"># and sign up</span>\n\n<span class="c"># run the tests</span>\n<span class="p">$</span> pnpm test\n<span class="p">$</span> bundle exec rspec',
  'magpiereply — zsh',
);


const stackChips = `<div style="display:flex;gap:10px;margin-top:18px;justify-content:center;flex-wrap:wrap"><span class="chip">${logo('docker')}Docker</span><span class="chip">${logo('postgresql')}Postgres</span><span class="chip">${logo('redis')}Redis</span></div>`;

export default {
  path: '/open-source/',
  title: 'Open source',
  description: 'The MagpieReply inbox is open source under the MIT license. Self-host it with Docker for free.',
  sections: [
    hero({
      layout: 'split',
      crumbs: [['Home', '/'], ['Open source']],
      eyebrow: 'Open source',
      title: 'Run the inbox on <em>your own servers.</em>',
      lead: 'The MagpieReply inbox is open source under the MIT license. Use it, change it and host it yourself for free.',
      ctas: [['View on GitHub', GITHUB, 'dark'], ['Self-host guide', '#self-host', 'line']],
      note: ['MIT license', 'Docker', 'Postgres and Redis'],
      visual: stage({ variant: 'ink', content: installAll + stackChips }),
    }),
    bento({
      id: 'included',
      eyebrow: "What's included",
      title: 'The whole inbox is <em>yours to run</em>',
      lead: 'Everything below ships in the open source repo. Magpie, the AI agent, is a separate service that runs on MagpieReply Cloud.',
      cards: [
        { span: 4, wide: true, title: 'Shared inbox', text: 'Statuses, priorities, assignment, teams, labels, private notes, mentions, saved replies, macros and bulk actions.', href: '/inbox/', linkText: 'See the inbox', visual: stage({ content: V.card({ title: 'All open', iconName: 'inbox', right: '<span class="ui-label">7 open</span>', body: `<div>${V.STORE_ROWS.slice(0, 4).map((row, index) => V.convRow({ ...row, on: index === 3 })).join('')}</div>` }), pad: 24 }) },
        { span: 2, title: 'Every channel', text: 'Website chat, email, WhatsApp, Messenger, Instagram, TikTok, Telegram, LINE, SMS, X and an API channel.', href: '/channels/', linkText: 'See channels', visual: stage({ variant: 'warm', content: P.allChannels({ cols: 2, gutter: 130, only: ['Website chat', 'Email', 'WhatsApp', 'X'] }), pad: 20 }) },
        { span: 2, title: 'Help center', text: 'Several portals with custom domains, categories and languages.', href: '/help-center/', linkText: 'See the help center', visual: stage({ variant: 'warm', content: V.helpCenter(), pad: 20 }) },
        { span: 2, title: 'Automations', text: 'Rules that route, label and reply when a conversation matches, plus auto-resolve.', visual: stage({ content: P.macro(), pad: 20 }) },
        { span: 2, title: 'Reports', text: 'Overview, agents, inboxes, teams, labels, satisfaction surveys and live views.', visual: stage({ variant: 'warm', content: V.survey(), pad: 20 }) },
        { span: 6, wide: true, title: 'APIs and webhooks', text: 'A full app API, a platform API for accounts and users, and a public API for the chat widget and help center.', visual: stage({ variant: 'ink', content: P.webhookLog(), pad: 28 }) },
      ],
    }),
    stats({
      dark: true,
      items: [
        ['Docker', 'the easiest way to run it'],
        ['Postgres', 'with pgvector'],
        ['Redis', 'for background jobs'],
        ['MIT', 'license, free forever'],
      ],
    }),
    steps({
      id: 'self-host',
      eyebrow: 'Self-host',
      title: 'Up and running <em>with Docker</em>',
      lead: 'The production compose file builds the MagpieReply image from the repo. Set your secrets in .env, prepare the database and start it.',
      ctas: [['View on GitHub', GITHUB, 'dark']],
      items: [
        { title: 'Get the code', text: 'Clone the repo onto any server that runs Docker.', variant: 'ink', visual: P.term('<span class="p">$</span> git clone \\\n  github.com/dev-perceptric/magpiereply\n<span class="p">$</span> cd magpiereply', 'step 1') },
        { title: 'Set secrets, prepare the database', text: 'Copy the example settings, fill in your secrets and run the setup task once.', variant: 'ink', visual: P.term('<span class="p">$</span> cp .env.example .env\n<span class="p">$</span> docker compose -f \\\n  docker-compose.production.yaml \\\n  run --rm rails bundle exec \\\n  rails db:magpiereply_prepare', 'step 2') },
        { title: 'Start it', text: 'Web, worker, Postgres and Redis start together. Open the app and sign up.', variant: 'ink', visual: P.stackServices() },
      ],
    }),
    split({
      id: 'develop',
      eyebrow: 'Run it locally',
      title: 'Work on <em>the code</em>',
      lead: 'To run MagpieReply on your own machine without Docker, you need:',
      ticks: [
        '<b>Ruby</b>, at the version in .ruby-version',
        '<b>Node</b>, at the version in .nvmrc, and pnpm',
        '<b>PostgreSQL</b> with the pgvector extension',
        '<b>Redis</b>',
      ],
      ctas: [['View on GitHub', GITHUB, 'line']],
      visual: stage({ variant: 'warm', content: pair(P.repoFiles(), runLocally) }),
    }),
    compare({
      id: 'compare',
      eyebrow: 'Self-hosted or Cloud',
      title: 'Pick <em>where it runs</em>',
      lead: 'Self-host the inbox for free, or let us run it for you and add Magpie.',
      head: ['', 'Self-hosted', 'MagpieReply Cloud'],
      rows: [
        ['Inbox for every channel', '✓', '✓'],
        ['Help center', '✓', '✓'],
        ['Automations and reports', '✓', '✓'],
        ['API and webhooks', '✓', '✓'],
        ['Contacts and companies', '✓', '✓'],
        ['Your data on your own servers', '✓', '–'],
        ['We run updates and backups', '–', '✓'],
        ['Magpie, the AI agent', '–', '✓'],
        ['Read-only lookups in your apps', '–', '✓'],
        ['Tests, spending caps and kill switches', '–', '✓'],
        ['Price', '$0', 'From $49 a month'],
        ['Support', 'Community on GitHub', 'Email'],
      ],
    }),
    links({
      eyebrow: 'Contribute',
      title: 'Build it <em>with us</em>',
      items: [
        { href: `${GITHUB}/issues`, icon: 'bug', title: 'Open an issue', text: 'Found a bug or have an idea? Tell us on GitHub.', cta: 'Open an issue' },
        { href: `${GITHUB}/pulls`, icon: 'git', title: 'Send a pull request', text: 'Want to fix it yourself? Pull requests are welcome.', cta: 'See pull requests' },
        { href: '/pricing/', icon: 'sparkle', title: 'Add Magpie', text: 'Let us run the inbox in our cloud, with Magpie answering first.', cta: 'See pricing' },
      ],
    }),
    faq({
      title: 'Questions about <em>open source</em>',
      items: [
        ['Is Magpie part of the open source code?', 'No. Magpie, the AI agent, is a separate service that runs on MagpieReply Cloud. Everything else, from the inbox to the help center and reports, is in the open source repo.'],
        ['What license is it under?', 'MIT. You can use it, change it and host it yourself for free.'],
        ['What do I need to self-host?', 'A server that runs Docker. The production compose file starts the web app, the worker, Postgres with pgvector and Redis.'],
        ['Where do I get help?', 'Open an issue on <a href="https://github.com/dev-perceptric/magpiereply/issues">GitHub</a>. MagpieReply Cloud plans come with email support.'],
      ],
    }),
    cta({ eyebrow: 'MagpieReply Cloud', title: 'Want <em>Magpie</em> on top?', lead: 'Let us run the inbox for you, with updates and backups, and add Magpie to answer first.', ctas: [['Get started', LINKS.SIGNUP, 'light'], ['See pricing', '/pricing/', 'ghost']] }),
  ],
};
