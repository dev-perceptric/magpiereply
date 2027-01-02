# Page builder

Every page on the site is a small file in `src/pages/` that lists its sections. `node src/build.mjs` turns each one into plain HTML (`/pricing/` → `pricing/index.html`, `/` → `index.html`, `/404` → `404.html`). Commit both the page file and the built HTML. Files starting with `_` are skipped, so shared helpers for a group of pages can live in `src/pages/<group>/_shared.mjs`.

```bash
cd website && node src/build.mjs && python3 -m http.server 8080
```

## Files

| File | What it holds |
|---|---|
| `src/kit.mjs` | `icon(name)`, `logo(name)` (brand logos from `assets/logos/`, CC0), `tile(name)` (an icon in a small bubble), `figure(name)` (a line drawing), `mark()`, `esc()` |
| `src/layout.mjs` | head, header with the Product, Solutions and Resources menus, footer; `LINKS` (signup, login, demo, contact). The homepage uses it too |
| `src/sections.mjs` | section builders: `hero`, `logos`, `split`, `bento`, `features`, `steps`, `stats`, `photoBand`, `compare`, `faq`, `cta`, `links`, `soonChips`, `prose`, `section`, and `stage`, `pair`, `duo`, `ruled`, `buttons`, `stateTag` |
| `src/visuals.mjs` | product screens in the app's own look (`V.*`) |
| `src/pages/product/_agent-visuals.mjs` | screens for setting Magpie up: procedures, reviewed changes, app keys, test questions |
| `src/pages/use-cases/_shared.mjs` | the skeleton every industry and use case page shares, and `beforeTheyBuy`, the section on questions people ask before they buy |
| `src/pages/use-cases/_sections.mjs` | the sections those pages share: the example chats in the opening, `jobs`, `duties` (what Magpie answers and what the team handles), `toolkit` and `appMap` |
| `src/flow.mjs` | the animated journeys: `flow({ stories })` plays a question from the first message to the last reply, and `appFlows()` does it for one app at a time. Both show real app screens, and `assets/site.js` plays them |
| `src/pages/home.mjs` | the homepage, whose animated scenes have their own `assets/home.css` and `assets/home.js` |
| `src/pages/_home-build.mjs` | the homepage's agent cards and its four setup steps, plus the small white cards (`mini`) both use |
| `src/pages/_home-features.mjs` | the homepage's card for every feature. A new feature gets a card here |
| `src/pages/_home-demos.mjs` | the people on the homepage and its inbox list |
| `src/pages/company/_compare.mjs` | the skeleton every compare page shares, our side of their tables, and the list of tools on `/compare/`. To add a tool, add it to `TOOLS`, its prices to `assets/compare.js`, a `compare-<tool>.mjs` page, a footer link and a sitemap line |
| `src/updates.mjs` | the entries on `/changelog/`. The newest one also shows in the Resources menu |
| `src/pages/resources/_api.mjs` | turns `swagger/swagger.json` into the API reference, and lists what it leaves out. Build again after you change the API docs |
| `assets/docs.css`, `assets/docs.js` | code blocks with a Copy button, and the API reference's layout |
| `src/call.mjs` | the phone call a voice agent answers, on the homepage and `/voice/` |
| `assets/base.css`, `assets/base.js` | the look and motion every page shares |
| `assets/site.css`, `assets/site.js` | every page except the homepage: sections, the screens kit (`.ui-*`) and the pricing period switch |
| `assets/compare.js` | the bill calculator on the compare pages. The build runs the same sums for the example tables |
| `assets/demo.js` | the live demo on `/ai-agent/` |
| `assets/photos/` | real photos: `team`, `phone`, `shoppers` (`.webp`) |

## A page

```js
import { LINKS } from '../layout.mjs';
import { cta, faq, hero, pair, split, stage } from '../sections.mjs';
import * as V from '../visuals.mjs';

export default {
  path: '/inbox/',
  title: 'Shared inbox',           // the tab title becomes "Shared inbox | MagpieReply"
  description: 'One sentence for search results.',
  sections: [
    hero({ layout: 'split', crumbs: [['Home', '/'], ['Product'], ['Shared inbox']], title: 'Every channel in <em>one inbox</em>', lead: '...', visual: stage({ tone: 'feathers', content: V.contact() }) }),
    split({ title: '...', lead: '...', ticks: ['<b>Bold start.</b> Rest of the line.'], link: ['See channels', '/channels/'], visual: stage({ content: pair(V.channelsGrid(), V.contact()) }) }),
    faq({ items: [['Question?', 'Answer.']] }),
    cta(),
  ],
};
```

## Menus

The Product, Solutions and Resources menus come from the lists at the top of `src/layout.mjs`, and the footer's Solutions and Resources columns use the same lists. When you add a page, put it in the right list there and in `sitemap.xml`. Keep each short line under about 34 characters, so it stays on one line.

## Look

The same look as the app: a near-white page (`--paper`), white cards with a thin border (`--line`) and evenly rounded corners, headlines in Commissioner and text in Hanken Grotesk. One green (`--accent`, `#0b8168`) marks buttons, links and results, and a pale mint (`--soft`) marks the one card or panel that matters most. No section is dark. On the homepage, the agent cards and the four setup steps have a solid color each: green, yellow, indigo and violet, the same ones the app's menu groups use. White cards sit on top of them. The tokens are at the top of `assets/base.css`.

Section headings sit in the middle with their short text under them, and light up word by word as they come into view. The first button in a pair is a green pill, and the second (`'link'` as its third value) is an outlined one. Yellow (`--mark`) also lights the part in use in a line drawing on a solid color.

Motion is part of the look: sections rise into view once, and the lines inside a product screen arrive one after another. People who ask their device for less motion get the finished page right away.

## Line drawings

`figure('tray')` puts a drawing from `assets/figures/` on the page. They're isometric, with one pixel lines and green on the one part that's in use, so they sit well next to the frame lines and feathers. Each one shows the idea next to it:

| Drawing | Shows | Drawing | Shows |
|---|---|---|---|
| `tray` | messages dropping into one inbox | `pile` | help articles stacked up |
| `bubbles` | a question and its answer | `reels` | past chats played back |
| `loupe` | a lens finding the facts | `gate` | a reply waiting for a person |
| `chairs` | a team around one table | `faders` | the limits you set |
| `shelf` | the article you need slides out | `stamp` | a reply that passed its check |
| `domino` | one event starting the next | `bell` | calling a person |
| `reader` | reading your content | `coins` | what each plan costs |
| `index` | finding one customer's card | `shops` | one shop's light still on |
| `handset` | a call being answered | | |

- Use each drawing once on a page.
- They follow the pointer and move by themselves. The Pause motion button in the footer stops that, along with the homepage's steps and tabs. People who ask their device for less motion get still drawings.
- They're decoration, so screen readers skip them. Say the idea in the text as well.

## Voice

The voice agent is part of every plan (`docs/voice.md`), so it has no tag and its button is the same sign-up as everything else. Each minute uses one credit (`docs/billing.md`).

## Rules for visuals

- Say what it does in plain words. A headline names the thing or the task ("Explain charges with Stripe connected"), so a reader who only reads the headlines still knows what Magpie does. Avoid slogans.
- Every page ends with `cta()`: a clear next step, and what happens after signing up.
- Parts that move by themselves teach something (`data-cycle` in `assets/site.js`). They wait while someone points at them, stop once someone picks a button, and follow Pause motion.
- Show the product. Every section with a visual uses a product screen from `V.*` on a `stage`, a line drawing, a real photo (`photoBand`) or real brand logos.
- Put screens on a `stage`. Tones are all pale: default and `gray`, `mint`, `blue`, `lilac` and `sky`. `feathers` is mint with drawn feathers. `bento` cards take the same tones.
- Each industry keeps one tone: online stores `mint`, B2B software `gray`, fintech `feathers`, travel `blue`, education `lilac`, marketplaces `mint`, wellness `sky`, home services `gray`, internet and phone `blue`.
- Two screens together: `pair(a, b)` stacks them with an offset; `duo(a, b)` puts them side by side with the second overlapping. Put the phone first in a `duo`, so the card stays readable on top of it.
- Content in screens must be true to the product: what Magpie does today (see `docs/ai-agent-plan.md` and the phase docs), real limits (5 websites of 50 pages, 50 files up to 20 MB, Auto after a replay test of 10+ replies at 90%, refunds proposed only, $50 approval line, 2 auto replies then a person). The demo companies are Tidewell Coffee (online store) and Ledgerly (B2B software).
- Headings may wrap one phrase in `<em>`; it turns green in the main heading and stays plain in the others.
- Tag features with `state`: `live` (works today), `soon` (Coming). Features that simply work need no tag.
- Copy follows the site's voice: plain words, short sentences, no hype.
