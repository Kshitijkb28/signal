#!/usr/bin/env node
/**
 * overflow.mjs — layout audit in the system Chrome (docs/DESIGN.md §12 "Overflow", "Hero fit", "Tap targets"),
 * 11 viewports × both themes:
 *   - nothing is wider than the viewport, and no text is cut off by the box around it (the measuring functions are in
 *     audit.mjs), at the top and once the whole page has been scrolled through
 *   - no entrance leaves text invisible: the hero's before it is scrolled away (it dissolves), every section's after
 *   - at 320×568 the hero fits: résumé link bottom ≤ 568 px, the echo band inside the hero, both h1 lines ≤ 288 px,
 *     measured in layout space, so the sub-copy's clipped reveal transform before 1.8 s does not count
 *   - on phones every interactive element's box is ≥ 44 × 44 px (inline text links by their padded hit box)
 *   - no console errors or warnings
 * Run it on a build of the longest allowed content too: CONTENT_FIXTURE=src/data/fixtures/content.max.json.
 *
 * Usage: node scripts/verify/overflow.mjs [url] [--viewports=390x844,1440x900] [--themes=day] [--tier=low] [--shots=dir]
 *        (default http://localhost:3100; the board does not change the layout, `--tier=low` only makes the run lighter)
 * `--shots` saves the page screen by screen, one image per viewport and theme. Exit code 1 on any failure.
 */
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";
import { cutText, findWide, smallTargets, unseenText } from "./audit.mjs";
import { CHROME, CHROME_ARGS, PHONE_UA, driverNote } from "./chrome.mjs";

const args = process.argv.slice(2);
const option = (name) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const url = (args.find((a) => !a.startsWith("--")) ?? "http://localhost:3100").replace(/\/$/, "");
const only = option("viewports")?.split(",");
const THEMES = option("themes")?.split(",") ?? ["day", "night"];
const shots = option("shots");
const tier = option("tier");

/** [width, height, kind] */
const VIEWPORTS = [
  [320, 568, "phone"],
  [360, 740, "phone"],
  [375, 667, "phone"],
  [390, 844, "phone"],
  [412, 915, "phone"],
  [430, 932, "phone"],
  [768, 1024, "tablet"],
  [1024, 768, "desktop"],
  [1280, 800, "desktop"],
  [1440, 900, "desktop"],
  [1920, 1080, "desktop"],
].filter(([w, h]) => !only || only.includes(`${w}x${h}`));
const TAP_MIN = 44;
const HERO_FIT_VIEWPORT = "320x568";
const HERO_LINE_MAX = 288;

/** Runs in the page: hero fit at the smallest phone (scrollY 0), in layout space (offset chain, transforms ignored). */
function heroFit(lineMax) {
  const top = (el) => {
    let y = 0;
    for (let node = el; node; node = node.offsetParent) y += node.offsetTop;
    return y;
  };
  const resume = document.getElementById("hero-cta-3");
  const band = document.querySelector(".echo-band");
  const hero = document.getElementById("top");
  // a line's box is the block; the type may still run past it
  const lines = [...document.querySelectorAll("#top h1 > span")].map((s) => s.scrollWidth);
  const problems = [];
  const resumeBottom = resume ? top(resume) + resume.offsetHeight : null;
  if (resumeBottom === null) problems.push("no #hero-cta-3");
  else if (resumeBottom > window.innerHeight) problems.push(`résumé link bottom ${resumeBottom} > ${window.innerHeight}`);
  if (!band || !hero) problems.push("no echo band / hero");
  else if (top(band) < top(hero) || top(band) + band.offsetHeight > top(hero) + hero.offsetHeight) problems.push("echo band outside the hero");
  for (const w of lines) if (w > lineMax) problems.push(`h1 line ${w} px > ${lineMax}`);
  return { problems, resumeBottom, lines };
}

if (shots) mkdirSync(shots, { recursive: true });
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: CHROME_ARGS });
let failures = 0;
let runs = 0;
try {
  for (const [width, height, kind] of VIEWPORTS) {
    for (const theme of THEMES) {
      const phone = kind === "phone";
      const context = await browser.newContext({
        viewport: { width, height },
        deviceScaleFactor: 1, // layout does not depend on it, and a busy machine draws less
        isMobile: phone,
        hasTouch: kind !== "desktop",
        ...(phone ? { userAgent: PHONE_UA } : {}),
      });
      await context.addInitScript((t) => {
        try {
          localStorage.setItem("kb-theme", t);
        } catch {
          /* ignore */
        }
      }, theme);
      const page = await context.newPage();
      page.setDefaultTimeout(180_000); // a busy machine is not a failure: shaders alone can block a page for half a minute
      const problems = new Set();
      page.on("console", (m) => (m.type() === "error" || m.type() === "warning") && !driverNote(m.text()) && problems.add(`console ${m.type()}: ${m.text().slice(0, 200)}`));
      page.on("pageerror", (e) => problems.add(`pageerror: ${e.message}`));
      await page.goto(`${url}/${tier ? `?tier=${tier}` : ""}`, { waitUntil: "load" });
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      await page.waitForTimeout(2400); // the hero's entrance ends within 1.8 s

      const audit = async (where, below) => {
        const [sw, cw] = await page.evaluate(() => [document.scrollingElement.scrollWidth, document.scrollingElement.clientWidth]);
        if (sw !== cw) problems.add(`${where}: the page is ${sw} px wide in a ${cw} px window`);
        for (const p of [...(await page.evaluate(findWide, { below })), ...(await page.evaluate(cutText, { below }))]) problems.add(`${where}: ${p}`);
      };
      // the first screen; further down the entrances have not run yet
      await audit("top", height * 0.9);
      // while the board itself spells the name (capture mode), the typeset one steps back
      for (const p of await page.evaluate(unseenText, { root: "#top", ignore: 'html[data-capture="on"] h1' })) problems.add(p);
      let fit = null;
      if (`${width}x${height}` === HERO_FIT_VIEWPORT) {
        fit = await page.evaluate(heroFit, HERO_LINE_MAX);
        for (const p of fit.problems) problems.add(`hero fit: ${p}`);
      }
      // through the page, two painted frames per step, so that every entrance runs; then audit all of it
      const total = await page.evaluate(() => document.scrollingElement.scrollHeight);
      for (let y = 0; y <= total; y += Math.round(height * 0.7)) {
        await page.evaluate((to) => new Promise((done) => (window.scrollTo(0, to), requestAnimationFrame(() => requestAnimationFrame(() => done())))), y);
        await page.waitForTimeout(80);
      }
      await page.waitForTimeout(1500);
      await audit("after scrolling");
      for (const p of await page.evaluate(unseenText, { root: ".sheet" })) problems.add(p);
      if (phone) for (const p of await page.evaluate(smallTargets, { min: TAP_MIN })) problems.add(`tap target: ${p}`);
      if (shots) {
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.waitForTimeout(400);
        await page.screenshot({ path: path.join(shots, `${width}x${height}-${theme}.png`) });
      }
      await context.close();

      runs++;
      const label = `${width}×${height} ${theme}`.padEnd(18);
      if (problems.size) {
        failures++;
        console.log(`FAIL ${label} ${problems.size} problem(s)`);
        for (const p of [...problems].slice(0, 30)) console.log(`       ${p}`);
      } else console.log(`ok   ${label}${fit ? ` (résumé link bottom ${fit.resumeBottom} px, h1 lines ${fit.lines.join("/")} px)` : ""}`);
    }
  }
} finally {
  await browser.close();
}
console.log(failures ? `\nFAILED: ${failures} of ${runs} runs` : `\nall ${runs} runs clean`);
process.exit(failures ? 1 : 0);
