# MagpieReply website

The marketing site: plain HTML built from small page files. Every page shares one look, with its header, footer, colors and motion in `assets/base.css` and `assets/base.js`. It's served from the domain root, so links start with `/`.

## How it's built

Every page is a file in `src/pages/` that lists its sections. Build them all with:

```bash
cd website && node src/build.mjs
```

The build writes plain HTML next to the other files (`/pricing/` → `pricing/index.html`), so commit the page file and the built HTML together. `src/README.md` explains the builder, the section builders and the product screens kit, and the rules for visuals: every visual is a product screen in the app's own look, a line drawing, a real photo or a real brand logo.

| Path | What it holds |
|---|---|
| `src/` | page builder: `build.mjs`, `layout.mjs` (head, nav, footer), `sections.mjs`, `visuals.mjs` (product screens), `kit.mjs` (icons, logos) and `pages/` |
| `release.sh` | starts the site in its container and puts each blog post live at its time |
| `src/sprite.svg` | the icons and app logos drawn on the homepage and in tiles; each page only carries the ones it uses |
| `src/icons.json` | the Lucide icons that `icon()` draws, written by `tools/icons.mjs` |
| `assets/base.css`, `assets/base.js` | shared by every page: colors, type, header, menus, buttons, questions, closing, footer, drawn feathers, line drawings, the motion switch and the reveal on scroll |
| `assets/home.css`, `assets/home.js` | the homepage's own scenes, pickers and price calculator |
| `assets/site.css`, `assets/site.js` | every other page's sections, the product screens kit and the pricing period switch |
| `assets/demo.js` | the live demo on `/ai-agent/`, which runs on prepared answers and never calls the real Magpie |
| `src/blog/` | the blog: posts, covers and the pages they turn into (see Blog below) |
| `assets/blog.css`, `assets/blog.js`, `assets/blog/` | the blog's look, its search and tabs, its covers and the homepage screenshots |
| `assets/figures/` | the line drawings: `magpie.js` (ours), `ocelot.js` (six made for Ocelot), `parts.js`, and the Hairline engine they run on (`hairline.js`, MIT) |
| `assets/logos/` | brand logos from Simple Icons (CC0) |
| `assets/photos/` | photos, as `.webp`. `small/` holds the crops for the opening, the questions and the closing, and `industries/` holds one per industry card on the homepage (from Pexels) |
| `.htaccess` | Hostinger server settings |

## Blog

Each post is a Markdown file in `src/blog/posts/`, and the file's name is its address: `how-to-write-a-help-article.md` becomes `/blog/how-to-write-a-help-article/`. The build stops if a post links to a page that isn't there. For how posts should read, see `docs/writing.md`.

**Posts go live by themselves, on our server.** `published` in a post is the moment it goes live, such as `2026-12-28T08:10-05:00`. The site's image holds a folder for each of those moments (`src/build.mjs --releases`, run by the `Dockerfile`), and `release.sh` in the site's container copies each folder into the site when its time comes. GitHub isn't part of that. A link to a post that isn't live yet shows as plain text until it is.

- To move a post, change its `published` time and push.
- To see what's gone live, run `docker logs magpiereply-site` on the server.
- `node src/build.mjs` also writes `blog/` with every post, including the ones to come, so you can read them at http://localhost:8080/blog/. That folder isn't committed.

To add a post:

1. Add the Markdown file. Copy the top part of another post: `title`, `desc`, `kind` (`best`, `alternatives` or `guide`), `published`, and `checked` (the day its facts were checked). Leave out `published` to keep it off the site. When you change a post later, add `updated` with the day, and the page shows "Last updated". The repo is public, so people can read a post's file on GitHub before it goes live.
2. End it with `## FAQ` and `## Related Posts`.
3. Give it a cover in `src/blog/covers.json`: a `tone` (green, amber, indigo or violet) and a `figure` from the line drawings. A guide also needs a customer's `question` and its `answer`. Then run `node tools/covers.cjs <slug>`.
4. Run `node src/build.mjs` to check it, then commit the post and its cover.

| In a post | Shows |
|---|---|
| `![Crisp's homepage](crisp "Crisp's homepage, December 2026.")` | the screenshot `assets/blog/shots/crisp.webp` in a browser window. The address comes from `src/blog/sites.json` |
| `::answer`, `::note`, `::checklist`, `::copy Title`, closed by `::end` | the short answer, a note, a checklist, or text with a Copy button |
| `::magpie Heading \| Text \| /pricing/ \| Button` | our own card, on one line |
| `**Pros:**` and `**Cons:**` before a list | check marks and dashes |

`node tools/shots.cjs <id>` takes a homepage screenshot again. That tool and `covers.cjs` need Playwright.

## Icons

The site runs on its own CSS and scripts, with no outside libraries. The one package in `package.json` is Lucide, which supplies the line icons. To add an icon, list it in `tools/icons.mjs`, then run:

```bash
cd website && npm install && npm run icons && node src/build.mjs
```

## Keeping the site in step with the app

Features carry a state tag that matches the build plan in `docs/ai-agent-plan.md`:

- `live`: works in the app today (the inbox, channels, help center, automations and reports)
- `beta`, "Early access": phases 1 to 3 of Magpie AI
- `soon`, "Coming": phases 4 to 9

When a phase ships, change its tags in the page files and rebuild. The 14-day trial is described in the pricing questions, the closing on most pages (`sections.mjs`), the comparison pages and many blog posts, so change them all if the trial changes (`docs/billing.md`).

The homepage's price calculator repeats the plan prices (`PLANS` in `assets/home.js`), and so does the calculator on the comparison pages (`OUR_PLANS` in `assets/compare.js`). The plan prices are also in the comparison pages, `/ai-agent/` and many blog posts too, so change them there when `/pricing/` changes.

## Preview

```bash
cd website && node src/build.mjs && python3 -m http.server 8080
```

Then open http://localhost:8080.

## Deploy

The site runs on the OVH server (149.56.19.140), next to the app. Every push to `claude/brave-mayer-66phgz` that changes
`website/` runs `.github/workflows/website-image.yml`: it builds the image (`website/Dockerfile`, Caddy with the rules in
`website/Caddyfile`), publishes `ghcr.io/dev-perceptric/magpiereply-site`, and the server's autodeploy container restarts
the site within 5 minutes. The run then checks the server shows the new commit at `/version.json`. On the server the site
lives in `/docker/magpiereply-site/` (`website/deploy/docker-compose.yml`), behind Traefik.

The Hostinger notes below are the old setup, kept until the Hostinger plan ends.

### First-time setup in hPanel

Add the site in hPanel as a Node.js project connected to GitHub, then use these build settings:

| Setting | Value |
|---|---|
| Repository | `dev-perceptric/magpiereply` |
| Branch | `hostinger-site` |
| Framework preset | Vite (or Other) |
| Root directory | `./` |
| Build command | `npm run build` (`npm run build:sdk` does the same, since hPanel may keep the app branch's command) |
| Package manager | npm |
| Output directory | `dist` |

The build only copies the public files into `dist/` (`tools/build.mjs`); there's nothing to compile and no packages to install. Hostinger deploys again on every push to `hostinger-site`.

magpiereply.com is registered elsewhere, so add the DNS records or nameservers hPanel shows at the domain's registrar, then turn on SSL in hPanel.

`.htaccess` sets the 404 page, forces HTTPS and hides the `src/` and `tools/` folders.

## Before launch

- Prices on `/pricing/` and the homepage are early access prices. Starter is $49 ($44 yearly), Growth is $149 ($134 yearly) and Business is $399 ($359 yearly). Confirm them before launch.
- Have a lawyer review `/terms/` and `/privacy/`. They're plain-language drafts with no company name or governing law yet.
- Check the placeholder addresses: `hello@magpiereply.com`, `security@magpiereply.com`, `privacy@magpiereply.com` and `/app/login`.
- Book a demo and Get early access open an email. Swap in a form or a booking link when there is one.

## Running cost

Hostinger web hosting: $0 extra a month at Beta (50 teams) and Growth (500 teams) if it shares a plan already paid for. On its own, a Premium Web Hosting plan is about $3 to $12 a month depending on the term (check). Fonts (Commissioner and Hanken Grotesk, the same two as the app) are served from `assets/fonts/` at no cost, under the SIL Open Font License.
