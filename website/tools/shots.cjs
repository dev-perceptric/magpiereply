// Takes the homepage screenshots the posts show, from the addresses in src/blog/sites.json.
//   node tools/shots.cjs             every site
//   node tools/shots.cjs <id> ...    only these
// Needs Playwright with Chromium. Writes assets/blog/shots/<id>.webp at 1440 by 900. Look at each one before you commit it,
// then change the month in the captions. Sites that turn automated visits away are reported and left alone.
const { readFileSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");
const { chromium } = require("playwright");

const site = join(__dirname, "..");
const SITES = JSON.parse(readFileSync(join(site, "src/blog/sites.json"), "utf8"));
const SITES_AT_ONCE = 6;

// The buttons that close a cookie notice.
const ACCEPT = [
  "#onetrust-accept-btn-handler", "#CybotCookiebotDialogBodyLevelButtonLevelOptinAllowAll", "#CybotCookiebotDialogBodyButtonAccept",
  "button[data-testid='cookie-policy-manage-dialog-accept-button']", "[data-cookiebanner='accept_button']", ".cky-btn-accept", "#hs-eu-confirmation-button",
];
const WORDS = /^(accept( all)?( cookies)?|allow( all)?( cookies)?|agree|i agree|got it|ok|okay|accept and continue|allow all cookies|accept all and close)$/i;

async function tidy(page) {
  await page.addStyleTag({ content: ".osano-cm-window,.osano-cm-dialog,#onetrust-consent-sdk,#CybotCookiebotDialog,#usercentrics-root{display:none!important}" }).catch(() => {});
  for (const sel of ACCEPT) {
    const b = page.locator(sel).first();
    if (await b.isVisible().catch(() => false)) { await b.click({ timeout: 2000 }).catch(() => {}); await page.waitForTimeout(500); }
  }
  for (const b of await page.locator("button, a[role=button], [role=button]").all()) {
    const t = ((await b.innerText().catch(() => "")) || "").trim();
    if (WORDS.test(t) && (await b.isVisible().catch(() => false))) { await b.click({ timeout: 2000 }).catch(() => {}); await page.waitForTimeout(500); break; }
  }
  // Whatever still floats over the page (chat bubbles, leftover banners, promo bars stuck to the bottom) goes.
  await page.evaluate(() => {
    const kill = ["#intercom-container", ".intercom-lightweight-app", "#hubspot-messages-iframe-container", "#drift-widget-container", "#launcher", "iframe[title*='chat' i]", "iframe[id*='chat' i]", "#credential_picker_container", "#onetrust-consent-sdk", "#CybotCookiebotDialog", "[id*='cookie' i][class*='banner' i]", "[class*='cookie' i][class*='banner' i]", "#usercentrics-root", ".osano-cm-window", "#truste-consent-track"];
    kill.forEach((s) => document.querySelectorAll(s).forEach((n) => n.remove()));
    for (const n of document.querySelectorAll("body *")) {
      const cs = getComputedStyle(n);
      if (cs.position !== "fixed") continue;
      const r = n.getBoundingClientRect();
      const nav = r.top < 130 && r.height < 170 && r.width > innerWidth * 0.5;
      // A fixed box that fills the screen is often the whole site; drop it only when it is a cookie wall.
      const big = r.width * r.height > innerWidth * innerHeight * 0.6;
      if (big && !/cookie|consent|privacy/i.test(n.innerText || "")) continue;
      if (!nav && r.width * r.height > 0) n.remove();
    }
    // Cookie notes that sit in the page itself: the smallest box with the words, grown to its own card.
    for (const n of [...document.querySelectorAll("body *")].reverse()) {
      if (!n.isConnected || !/we use cookies|cookie preferences|cookie settings|this website uses cookies/i.test(n.innerText || "")) continue;
      let box = n;
      while (box.parentElement && box.parentElement !== document.body && (box.parentElement.innerText || "").length < 900) box = box.parentElement;
      if ((box.innerText || "").length < 900) box.remove();
    }
    document.querySelectorAll("img").forEach((image) => {
      if (image.src && image.complete && !image.naturalWidth) image.style.visibility = "hidden";
    });
    document.documentElement.style.overflow = "auto";
    document.body.style.overflow = "auto";
    scrollTo(0, 0);
  });
  await page.waitForTimeout(400);
}

// Chromium saves webp only from a canvas, so the screenshot goes through a blank page.
async function toWebp(context, png) {
  const blank = await context.newPage();
  const data = await blank.evaluate(async (base64) => {
    const picture = await createImageBitmap(await (await fetch(`data:image/png;base64,${base64}`)).blob());
    const canvas = Object.assign(document.createElement("canvas"), { width: picture.width, height: picture.height });
    canvas.getContext("2d").drawImage(picture, 0, 0);
    return canvas.toDataURL("image/webp", 0.84).split(",")[1];
  }, png.toString("base64"));
  await blank.close();
  return Buffer.from(data, "base64");
}

async function capture(context, id) {
  const page = await context.newPage();
  try {
    const response = await page.goto(SITES[id], { waitUntil: "domcontentloaded", timeout: 25000 });
    if (!response.ok()) throw new Error(`answered ${response.status()}`);
    await page.waitForLoadState("networkidle", { timeout: 7000 }).catch(() => {});
    // A short scroll wakes up pictures that wait to be seen.
    await page.mouse.wheel(0, 600);
    await page.waitForTimeout(500);
    await page.mouse.wheel(0, -600);
    await page.waitForTimeout(900);
    await tidy(page);
    await page.waitForTimeout(1200);
    await tidy(page);
    writeFileSync(join(site, `assets/blog/shots/${id}.webp`), await toWebp(context, await page.screenshot()));
    console.log(`${id}: saved`);
  } catch (error) {
    console.log(`${id}: left as it was (${error.message.split("\n")[0]})`);
  }
  await page.close();
}

async function main() {
  const queue = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(SITES);
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "en-US" });
  const worker = async () => {
    for (let id = queue.shift(); id; id = queue.shift()) await capture(context, id);
  };
  await Promise.all(Array.from({ length: SITES_AT_ONCE }, worker));
  await browser.close();
}

main();
