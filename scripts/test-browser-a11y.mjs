// Stage C cross-browser / device / accessibility checks.
// Uses Playwright IF it is importable (set PLAYWRIGHT_MODULE to a module
// path if it is installed outside this repo); otherwise skips cleanly and
// prints the exact install commands. No dependency is added by this
// script. Firefox/WebKit run only if their Playwright browsers are
// installed. Local SQLite only; production build + seed first.
import { spawn } from "node:child_process";
import fs from "node:fs";

let pass = 0, fail = 0;
function check(name, ok, extra = "") {
  console.log(`${ok ? "PASS" : "FAIL"} — ${name}${extra ? " — " + extra : ""}`);
  ok ? pass++ : fail++;
}
let pw = null;
for (const spec of [process.env.PLAYWRIGHT_MODULE, "playwright", "playwright-core"].filter(Boolean)) {
  try { pw = await import(spec); break; } catch {}
}
if (!pw) {
  console.log("SKIP — Playwright not importable. To enable (outside this repo):");
  console.log("  npm install -D playwright && npx playwright install chromium firefox webkit");
  console.log("Browser/a11y checks NOT verified in this run.");
  process.exit(0);
}
function dotEnv(name) {
  if (process.env[name]) return process.env[name];
  try {
    for (const line of fs.readFileSync(".env", "utf8").split(/\r?\n/)) {
      const m = line.match(/^([A-Z_]+)=(.*)$/);
      if (m && m[1] === name) return m[2].replace(/^"|"$/g, "");
    }
  } catch {}
  return "";
}
if (!dotEnv("DATABASE_URL").startsWith("file:")) {
  console.error("Refusing: DATABASE_URL is not a local SQLite file.");
  process.exit(2);
}
const PORT = 3116, BASE = `http://127.0.0.1:${PORT}`;
const server = spawn(process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-p", String(PORT)],
  { stdio: "pipe", env: { ...process.env,
      SESSION_SECRET: dotEnv("SESSION_SECRET"),
      CERT_SECRET: dotEnv("CERT_SECRET"), GEMINI_API_KEY: "",
      RATE_LIMIT_LOGIN_PER_10MIN: "500" } });
for (let i = 0; i < 60; i++) {
  try { const r = await fetch(BASE + "/"); if (r.status === 200) break; } catch {}
  await new Promise((r) => setTimeout(r, 500));
}

async function loginPage(context, identifier) {
  const page = await context.newPage();
  await page.goto(BASE + "/", { waitUntil: "networkidle" });
  await page.fill('input[name="identifier"], input[type="text"]', identifier).catch(async () => {
    await page.locator("input").first().fill(identifier);
  });
  await page.fill('input[type="password"]', "demo1234");
  await page.click('button[type="submit"]');
  await page.waitForLoadState("networkidle");
  return page;
}

async function gotoRetry(page, url) {
  await page.waitForTimeout(800);
  try { await page.goto(url, { waitUntil: "domcontentloaded" }); }
  catch { await page.waitForTimeout(1000); await page.goto(url, { waitUntil: "domcontentloaded" }); }
  await page.waitForTimeout(1500);
}
function luminance([r, g, b]) {
  const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
function contrast(a, b) {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}
const parseRgb = (s) => (s.match(/\d+/g) || []).slice(0, 3).map(Number);

for (const engine of ["chromium", "firefox", "webkit"]) {
  let browser;
  try {
    browser = await pw[engine].launch();
  } catch (e) {
    console.log(`SKIP — ${engine} browser not installed (${String(e.message).split("\n")[0]}). ` +
      `Install with: npx playwright install ${engine}`);
    continue;
  }
  try {
    // Viewports + overflow + contrast, light and dark.
    for (const width of [320, 360, 390, 768, 1280, 1440]) {
      const ctx = await browser.newContext({ viewport: { width, height: 900 } });
      const page = await loginPage(ctx, "SP25-BCS-004");
      const overflow = await page.evaluate(() =>
        document.documentElement.scrollWidth - document.documentElement.clientWidth);
      check(`${engine} ${width}px: no sideways page scroll`, overflow <= 0, `overflow=${overflow}`);
      await ctx.close();
    }
    for (const scheme of ["light", "dark"]) {
      const ctx = await browser.newContext({ colorScheme: scheme, viewport: { width: 1280, height: 900 } });
      const page = await loginPage(ctx, "SP25-BCS-004");
      const colours = await page.evaluate(() => {
        const cs = getComputedStyle(document.body);
        return { color: cs.color, bg: cs.backgroundColor };
      });
      const ratio = contrast(parseRgb(colours.color), parseRgb(colours.bg));
      check(`${engine} ${scheme}: body text contrast >= 4.5:1`, ratio >= 4.5,
        `ratio=${ratio.toFixed(2)}`);
      await ctx.close();
    }
    // Urdu RTL + tracker/table/chart accessible names (student + admin).
    {
      const ctx = await browser.newContext({ viewport: { width: 360, height: 900 } });
      const page = await loginPage(ctx, "SP25-BCS-004");
      await gotoRetry(page, BASE + "/track");
      const tracker = await page.evaluate(() => {
        const el = document.querySelector('[aria-label*="rogress"], .step-tracker, [class*="tracker"]');
        return el ? (el.getAttribute("aria-label") || el.textContent.trim().slice(0, 40)) : "";
      });
      check(`${engine}: step tracker present with accessible name/text`, !!tracker);
      const unnamed = await page.evaluate(() =>
        [...document.querySelectorAll("input,select,textarea")].filter((el) =>
          !el.getAttribute("aria-label") && !el.id ||
          (el.id && !document.querySelector(`label[for="${el.id}"]`) &&
           !el.getAttribute("aria-label") && !el.getAttribute("aria-labelledby"))).length);
      check(`${engine}: form fields have accessible names`, unnamed === 0, `unnamed=${unnamed}`);
      await ctx.close();
    }
    {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
      const page = await loginPage(ctx, "admin@campusos.demo");
      await gotoRetry(page, BASE + "/analytics");
      const chart = await page.evaluate(() => {
        const svg = document.querySelector("svg[role='img'], svg[aria-label], figure svg");
        const table = document.querySelector("table");
        const caption = table?.querySelector("caption")?.textContent?.trim() || "";
        const thScope = table ? [...table.querySelectorAll("th")].every((th) => th.scope || th.textContent.trim()) : false;
        return { chart: !!svg, caption: !!caption || !!table, thScope };
      });
      check(`${engine}: analytics chart has accessible graphic`, chart.chart);
      check(`${engine}: analytics table present with headers`, chart.caption && chart.thScope);
      await ctx.close();
    }
    // Urdu RTL at phone width.
    {
      const ctx = await browser.newContext({ viewport: { width: 360, height: 900 } });
      await ctx.addCookies([{ name: "campusos-lang", value: "ur", url: BASE }]);
      const page = await loginPage(ctx, "SP25-BCS-004");
      const info = await page.evaluate(() => ({
        dir: document.documentElement.dir, lang: document.documentElement.lang,
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      }));
      check(`${engine}: Urdu interface is RTL (dir=rtl, lang=ur)`,
        info.dir === "rtl" && info.lang === "ur", JSON.stringify(info));
      check(`${engine}: Urdu 360px no sideways scroll`, info.overflow <= 0);
      await ctx.close();
    }
    // Keyboard-only: tab from top, focus must be visible somewhere in
    // the first 15 stops; reduced motion honoured; offline page shell.
    {
      const ctx = await browser.newContext({
        viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
      const page = await ctx.newPage();
      await page.goto(BASE + "/", { waitUntil: "networkidle" });
      let visibleFocus = false, stops = 0;
      for (let i = 0; i < 15; i++) {
        await page.keyboard.press("Tab");
        const info = await page.evaluate(() => {
          const el = document.activeElement;
          if (!el || el === document.body) return null;
          const cs = getComputedStyle(el);
          return { tag: el.tagName,
            outline: cs.outlineStyle !== "none" && cs.outlineWidth !== "0px",
            shadow: cs.boxShadow !== "none" };
        });
        if (info) { stops++; if (info.outline || info.shadow) visibleFocus = true; }
      }
      check(`${engine}: keyboard tab stops exist (${stops}) with visible focus`,
        stops > 0 && visibleFocus);
      const motion = await page.evaluate(() =>
        matchMedia("(prefers-reduced-motion: reduce)").matches);
      check(`${engine}: reduced-motion emulation active`, motion);
      await ctx.setOffline(true);
      const offlineOk = await page.reload({ waitUntil: "domcontentloaded" })
        .then(() => true).catch(() => false);
      console.log(`INFO — ${engine} offline reload ${offlineOk ? "served from cache/shell" : "fails (no service worker; expected, documented)"}`);
      await ctx.close();
    }
  } finally {
    await browser.close();
  }
}
server.kill();
console.log(`\nBrowser/a11y: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
