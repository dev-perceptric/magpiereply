// Sections shared by the compare pages (/compare/intercom/, /compare/zendesk/).
import { logo } from '../../kit.mjs';
import { bento, stage, steps } from '../../sections.mjs';
import * as V from '../../visuals.mjs';
import { knowledgeMove, theirSide } from './_visuals.mjs';

const selfHost = V.terminal('<span class="c"># the open source inbox</span>\n<span class="p">$</span> docker compose up -d\n<span class="g">✓</span> web and worker\n<span class="g">✓</span> postgres and redis', 'magpiereply')
  + `<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:14px;justify-content:center"><span class="chip">${logo('docker')}Docker</span><span class="chip">${logo('postgresql')}Postgres</span><span class="chip">${logo('redis')}Redis</span></div>`;

// What Magpie shows on every reply, each next to what the other tool's own pages say.
// their: { sources, factCheck, traces, tests, openSource } as short phrases.
export function magpieSideBySide({ name, logoName, readFrom, their }) {
  const line = text => theirSide(logoName, name, text);
  return bento({
    eyebrow: 'On every reply',
    title: 'What you can see on <em>every reply</em>',
    lead: `Each card is a screen from MagpieReply. Under it is what ${readFrom} say about the same thing.`,
    cards: [
      {
        span: 3,
        title: 'Sources on every reply',
        text: `Each reply lists the articles, pages, files and app lookups it used, by name, so your team can check it in one click.${line(their.sources)}`,
        visual: stage({ content: V.sources([{ icon: 'book', name: 'Shipping and delivery', sub: 'Help center', tag: 'Article' }, { icon: 'globe', name: 'tidewellcoffee.com/faq', sub: 'Website', tag: 'Page' }, { app: 'stripe', name: 'Charges for Maya', sub: 'Stripe lookup', tag: 'App' }]), pad: 24 }),
      },
      {
        span: 3,
        title: 'A fact check before anyone sees it',
        text: `A second model reads each reply against its sources. A claim it can't find holds the reply for a person.${line(their.factCheck)}`,
        visual: stage({ variant: 'warm', content: V.factCheck({ claims: [['Arrives in 4 to 7 business days', true], ['Roasted Monday to Thursday', true], ['Free express shipping', false]], passed: false }), pad: 24 }),
      },
      {
        span: 2,
        title: 'Traces',
        text: `Every step behind a reply, with its time and cost.${line(their.traces)}`,
        visual: stage({ content: V.trace(), pad: 20 }),
      },
      {
        span: 2,
        title: 'Replay tests',
        text: `Magpie answers your own past conversations again, graded against what your team sent.${line(their.tests)}`,
        visual: stage({ variant: 'warm', content: V.replay(), pad: 20 }),
      },
      {
        span: 2,
        title: 'Open source inbox',
        text: `The inbox is MIT licensed. Run it on your own servers, or let us run it for you.${line(their.openSource)}`,
        visual: stage({ variant: 'ink', content: selfHost, pad: 20 }),
      },
    ],
  });
}

// The three switching steps, with the old help center added as a website.
export function switching({ name, site }) {
  return steps({
    eyebrow: 'Switching',
    title: 'Move over in an <em>afternoon</em>',
    items: [
      { title: '1. Connect your channels', text: 'Add website chat, sign in with Google or Microsoft for email, and connect WhatsApp, Instagram and Messenger.', visual: V.channelsGrid(['chat', 'email', 'whatsapp', 'instagram', 'messenger', 'telegram']) },
      { title: '2. Point Magpie at your help content', text: `Keep your ${name} help center live while you move: Magpie can read it as a website, up to 50 pages, and read it again every day.`, visual: knowledgeMove(site), variant: 'warm' },
      { title: '3. Test, then go live', text: 'Start in Draft mode, run a replay test on past questions, and switch to Auto when Magpie passes.', visual: V.modes({ active: 'draft' }) },
    ],
  });
}
