# Page builder

Every page on the site is a small file in `src/pages/` that lists its sections. `node src/build.mjs` turns each one into plain HTML (`/pricing/` → `pricing/index.html`, `/` → `index.html`, `/404` → `404.html`). Commit both the page file and the built HTML. Files starting with `_` are skipped, so shared helpers for a group of pages can live in `src/pages/<group>/_shared.mjs`.

```bash
cd website && node src/build.mjs && python3 -m http.server 8080
```

## Files

| File | What it holds |
|---|---|
| `src/kit.mjs` | `icon(name)`, `logo(name)` (brand logos from `assets/logos/`, CC0), `mark()`, `esc()` |
| `src/layout.mjs` | head, nav with the Product menu, footer; `LINKS` (signup, login, demo, contact) |
| `src/sections.mjs` | section builders: `hero`, `logos`, `split`, `bento`, `features`, `steps`, `stats`, `photoBand`, `compare`, `faq`, `cta`, `links`, `prose`, `section`, `vs`, `rows`, and `stage`, `pair`, `duo`, `buttons`, `stateTag` |
| `src/visuals.mjs` | product screens in the app's own look (`V.*`) |
| `src/pages/home.mjs`, `src/home-sprite.svg` | the homepage, which brings its own `shell` (header, footer, fonts, styles and script) |
| `assets/home.css`, `assets/home.js` | the homepage's styles and motion |
| `assets/site.css` | every other page's styles, including the screens kit (`.ui-*`) |
| `assets/site.js` | nav, menu, reveal on scroll, pricing period switch |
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
    hero({ layout: 'split', crumbs: [['Home', '/'], ['Product'], ['Shared inbox']], eyebrow: 'Shared inbox', title: 'Every channel in <em>one inbox</em>', lead: '...', visual: stage({ variant: 'blue', content: V.inboxOnly() }) }),
    split({ eyebrow: '01 / Channels', title: '...', lead: '...', ticks: ['<b>Bold start.</b> Rest of the line.'], link: ['See channels', '/channels/'], visual: stage({ content: pair(V.channelsGrid(), V.contact()) }) }),
    faq({ items: [['Question?', 'Answer.']] }),
    cta(),
  ],
};
```

## Look

A near-white page (`#fcfcfc`), ink `#222`, one green (`#0b8168`, darker `#075f50` for outline buttons and links, tint `#e9f3f2`), thin `#e3e3e3` borders, pill buttons, Inter with light-weight headings, and Roboto Mono for labels in screens. The tokens are at the top of `assets/site.css`; the green theme layer near the end overrides the older rules.

The homepage has its own look: Familjen Grotesk headlines, speech-bubble corners, drawn feathers and animated scenes. The same green ties it to the other pages.

## Rules for visuals

These cover every page except the homepage.

- Show the product. Every section with a visual uses a product screen from `V.*` on a `stage`, a real photo (`photoBand`, `stage({ variant: 'photo', photo: 'team' })`) or real brand logos. No icon-only illustrations and no line drawings.
- Put screens on a `stage`. Variants: default (white panel), `warm` (light gray), `blue` (green tint), `ink` (dark green), `photo`, `flat`.
- Two screens together: `pair(a, b)` stacks them with an offset; `duo(a, b)` puts them side by side with the second overlapping (good for a phone next to a card). Avoid `floats`; they crowd on smaller screens.
- Content in screens must be true to the product: what Magpie does today (see `docs/ai-agent-plan.md` and the phase docs), real limits (5 websites of 50 pages, 50 files up to 20 MB, Auto after a replay test of 10+ replies at 90%, refunds proposed only, $50 approval line, 2 auto replies then a person). The demo companies are Tidewell Coffee (online store) and Ledgerly (B2B software).
- Headings may wrap one phrase in `<em>`; it renders like the rest of the heading.
- Tag features with `state`: `live` (works today), `beta` (Early access: Magpie phases 1 to 3), `soon` (Coming).
- Copy follows the site's voice: plain words, short sentences, no hype.
