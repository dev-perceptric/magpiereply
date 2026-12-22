# Page builder

Every page on the site is a small file in `src/pages/` that lists its sections. `node src/build.mjs` turns each one into plain HTML (`/pricing/` → `pricing/index.html`, `/` → `index.html`, `/404` → `404.html`). Commit both the page file and the built HTML. Files starting with `_` are skipped, so shared helpers for a group of pages can live in `src/pages/<group>/_shared.mjs`.

```bash
cd website && node src/build.mjs && python3 -m http.server 8080
```

## Files

| File | What it holds |
|---|---|
| `src/kit.mjs` | `icon(name)`, `logo(name)` (brand logos from `assets/logos/`, CC0), `tile(name)` (an icon in a small bubble), `figure(name, tone)` (a line drawing), `mark()`, `esc()` |
| `src/layout.mjs` | head, header with the Product menu, footer; `LINKS` (signup, login, demo, contact). The homepage uses it too |
| `src/sections.mjs` | section builders: `hero`, `logos`, `split`, `bento`, `features`, `steps`, `stats`, `photoBand`, `compare`, `faq`, `cta`, `links`, `soonChips`, `prose`, `section`, and `stage`, `pair`, `duo`, `ruled`, `buttons`, `stateTag` |
| `src/visuals.mjs` | product screens in the app's own look (`V.*`) |
| `src/pages/home.mjs` | the homepage, whose animated scenes have their own `assets/home.css` and `assets/home.js` |
| `src/pages/_home-demos.mjs` | the four product demos in the homepage's tour |
| `assets/base.css`, `assets/base.js` | the look and motion every page shares |
| `assets/site.css`, `assets/site.js` | every page except the homepage: sections, the screens kit (`.ui-*`) and the pricing period switch |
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
    hero({ layout: 'split', crumbs: [['Home', '/'], ['Product'], ['Shared inbox']], title: 'Every channel in <em>one inbox</em>', lead: '...', visual: stage({ tone: 'dark', content: V.contact() }) }),
    split({ title: '...', lead: '...', ticks: ['<b>Bold start.</b> Rest of the line.'], link: ['See channels', '/channels/'], visual: stage({ content: pair(V.channelsGrid(), V.contact()) }) }),
    faq({ items: [['Question?', 'Answer.']] }),
    cta(),
  ],
};
```

## Look

A white page with thin ruled lines (`--line`), ink headlines in Familjen Grotesk, body text in Inter and small labels in Geist Mono. One green (`--accent`, `#0b8168`) marks links and results. Buttons and panels have speech-bubble corners: rounded on three sides, nearly square at the bottom left. The tokens are at the top of `assets/base.css`.

Section headings sit on the left with their short text on the right. The first button in a pair is black, and the second (`'link'` as its third value) is a text link with an arrow.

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
| `index` | finding one customer's card | `shops` | one shop's light still on at night |

- Use each drawing once on a page. Give it the tone `green` or `night` on a dark panel.
- They follow the pointer and move by themselves. The Pause motion button in the footer stops that, along with the homepage's tabs and its changing word. People who ask their device for less motion get still drawings.
- They're decoration, so screen readers skip them. Say the idea in the text as well.

## Rules for visuals

- Show the product. Every section with a visual uses a product screen from `V.*` on a `stage`, a line drawing, a real photo (`photoBand`) or real brand logos.
- Put screens on a `stage`. Tones: default (light gray), `mint`, `lilac` and `sky` (light), `dark`, `green`, `navy` and `ink` (dark). `dark` adds drawn feathers. `bento` cards take the same tones.
- Each industry keeps the color of its homepage scene: online stores `mint`, B2B software `ink`, fintech `dark`, travel `navy`, education `lilac`, marketplaces `green`, wellness `sky`.
- Two screens together: `pair(a, b)` stacks them with an offset; `duo(a, b)` puts them side by side with the second overlapping. Put the phone first in a `duo`, so the card stays readable on top of it.
- Content in screens must be true to the product: what Magpie does today (see `docs/ai-agent-plan.md` and the phase docs), real limits (5 websites of 50 pages, 50 files up to 20 MB, Auto after a replay test of 10+ replies at 90%, refunds proposed only, $50 approval line, 2 auto replies then a person). The demo companies are Tidewell Coffee (online store) and Ledgerly (B2B software).
- Headings may wrap one phrase in `<em>`; it turns green in the main heading and stays plain in the others.
- Tag features with `state`: `live` (works today), `beta` (Early access: Magpie phases 1 to 3), `soon` (Coming).
- Copy follows the site's voice: plain words, short sentences, no hype.
