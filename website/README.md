# MagpieReply website

The marketing site: plain HTML built from small page files, one stylesheet and two small scripts. It's served from the domain root, so links start with `/`.

## How it's built

Every page is a file in `src/pages/` that lists its sections. Build them all with:

```bash
cd website && node src/build.mjs
```

The build writes plain HTML next to the other files (`/pricing/` → `pricing/index.html`), so commit the page file and the built HTML together. `src/README.md` explains the builder, the section builders and the product screens kit, and the rules for visuals: every visual is a product screen in the app's own look, a real photo or a real brand logo.

| Path | What it holds |
|---|---|
| `src/` | page builder: `build.mjs`, `layout.mjs` (head, nav, footer), `sections.mjs`, `visuals.mjs` (product screens), `kit.mjs` (icons, logos) and `pages/` |
| `assets/site.css` | every style |
| `assets/site.js` | nav, Product menu, reveal on scroll, pricing period switch |
| `assets/demo.js` | the homepage's live demo, which runs on prepared answers and never calls the real Magpie |
| `assets/logos/` | brand logos from Simple Icons (CC0) |
| `assets/photos/` | photos, as `.webp` |
| `.htaccess` | Hostinger server settings |

## Keeping the site in step with the app

Features carry a state tag that matches the build plan in `docs/ai-agent-plan.md`:

- `live`: works in the app today (the inbox and everything from the open source core)
- `beta`, "Early access": phases 1 to 3 of Magpie AI
- `soon`, "Coming": phases 4 to 9

When a phase ships, change its tags in the page files and rebuild. When billing is switched on (`docs/billing.md`), change the "Can we try it first?" answer on `/pricing/` to describe the 14-day trial.

## Preview

```bash
cd website && node src/build.mjs && python3 -m http.server 8080
```

Then open http://localhost:8080.

## Deploy

The site is hosted on Hostinger. Hostinger's Git deploy copies a whole branch into `public_html`, so the site's files are published to their own branch, `hostinger-site`, with `website/` as its top level.

After the site changes, publish the branch:

```bash
bash website/tools/publish-hostinger.sh
```

Hostinger's Git auto-deploy isn't turned on for magpiereply.com today (hPanel, Websites, magpiereply.com, Git), so the push alone doesn't change the live site. Until it is, upload the built files with Hostinger's file upload API: run `npm run build`, then send each file in `dist/` to `public_html` (`POST /api/hosting/v1/files/upload-urls`, then a TUS upload per file with `?override=true`), and purge the CDN cache.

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

- Prices on `/pricing/` and the homepage are early access prices. Starter is $49 ($44 yearly) and Growth is $149 ($134 yearly), at least 3 times the AI cost per team in `docs/ai-agent-plan.md`. Confirm them before launch.
- Have a lawyer review `/terms/` and `/privacy/`. They're plain-language drafts with no company name or governing law yet.
- Check the placeholder addresses: `hello@magpiereply.com`, `security@magpiereply.com`, `privacy@magpiereply.com` and `/app/login`.
- Book a demo and Get early access open an email. Swap in a form or a booking link when there is one.

## Running cost

Hostinger web hosting: $0 extra a month at Beta (50 teams) and Growth (500 teams) if it shares a plan already paid for. On its own, a Premium Web Hosting plan is about $3 to $12 a month depending on the term (check). Fonts (Geist, Geist Mono and Instrument Serif) load from Google Fonts at no cost.
