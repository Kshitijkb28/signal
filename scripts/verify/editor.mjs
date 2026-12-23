#!/usr/bin/env node
/**
 * editor.mjs — the in-page editor in demo mode (`?edit=demo`, a build with NEXT_PUBLIC_EDITOR_DEMO=1), on phones,
 * a tablet and desktops, in the system Chrome like the other verify scripts:
 *   - the edit bar replaces the header; every section has its Edit button; no text stays hidden; the site is in calm mode
 *   - every panel opens with nothing wider than the viewport and every visible control ≥ 44 × 44 px; the side panel
 *     covers no text of the page beside it
 *   - adding a role shows at once: the new card first, numbered 01, the annotation and the Companies stat recounted
 *   - the longest allowed content (the max fixture, restored as a draft) fits, with and without a panel open
 *   - the draft survives a reload (the restore banner), Discard returns to the published content
 *   - no console errors or warnings
 *
 * Usage: node scripts/verify/editor.mjs [url] [--viewports=390x844,1440x900] [--shots=dir]
 */
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";
import { crowdedBar, cutText, findWide, unseenText } from "./audit.mjs";
import { CHROME, CHROME_ARGS, PHONE_UA, driverNote } from "./chrome.mjs";
import { EDITOR_SITE } from "../../src/lib/editor-site.ts";

const args = process.argv.slice(2);
const url = (args.find((a) => !a.startsWith("--")) ?? "http://localhost:3100").replace(/\/$/, "");
const shots = args.find((a) => a.startsWith("--shots="))?.slice("--shots=".length);
const onlyViewports = args.find((a) => a.startsWith("--viewports="))?.slice("--viewports=".length).split(",");
const VIEWPORTS = [
  [320, 568, "phone"],
  [390, 844, "phone"],
  [768, 1024, "tablet"],
  [1280, 720, "desktop"],
  [1440, 900, "desktop"],
].filter(([w, h]) => !onlyViewports || onlyViewports.includes(`${w}x${h}`));
const PANELS = ["hero", "about", "experience", "projects", "stack", "education", "contact"];
const TAP_MIN = 44;
const BAR = '[role="region"][aria-label="Editor"]';
/** from this width the form stands beside the page (`useSidePanel` in src/components/editor/host.ts) */
const SIDE_PANEL_FROM = 1280;
const content = JSON.parse(readFileSync("src/data/content.json", "utf8"));
const companies = [...new Set(["Acme Labs", ...content.experience.map((j) => j.company)])];
const companyList = companies.length > 3 ? `${companies.slice(0, 3).join(" · ")} +${companies.length - 3} more` : companies.join(" · ");
const since = Math.min(...content.experience.map((j) => Number(j.start.slice(0, 4))));
if (shots) mkdirSync(shots, { recursive: true });

/** Runs in the page: horizontal overflow, and visible controls in `root` smaller than 44 × 44. */
function audit({ TAP_MIN, rootSelector }) {
  const problems = [];
  const vw = window.innerWidth;
  if (document.scrollingElement.scrollWidth > document.documentElement.clientWidth + 1) problems.push(`page scrolls sideways (${document.scrollingElement.scrollWidth} > ${vw})`);
  const root = document.querySelector(rootSelector);
  if (!root) return [...problems, `no ${rootSelector}`];
  const r = root.getBoundingClientRect();
  if (r.left < -0.5 || r.right > vw + 0.5) problems.push(`${rootSelector} spans ${Math.round(r.left)}…${Math.round(r.right)} of ${vw}`);
  for (const el of root.querySelectorAll("button, input, textarea, select, a[href]")) {
    const b = el.getBoundingClientRect();
    if (b.width === 0 || b.height === 0 || getComputedStyle(el).visibility === "hidden") continue;
    if (b.right > vw + 0.5 || b.left < -0.5) problems.push(`${el.tagName.toLowerCase()} "${(el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 30)}" crosses the edge`);
    const small = el.type === "checkbox" ? false : b.width < TAP_MIN - 0.5 || b.height < TAP_MIN - 0.5;
    const tag = el.tagName.toLowerCase();
    if (small) problems.push(`${tag} "${(el.getAttribute("aria-label") || el.textContent || el.placeholder || "").trim().slice(0, 30)}" is ${Math.round(b.width)}×${Math.round(b.height)}`);
  }
  return problems;
}

/** Runs in the page: text of the page that the side panel covers (a sideways scroller can be scrolled, a moving ribbon comes round). */
function underPanel() {
  const edge = document.querySelector("#editor-panel").getBoundingClientRect().left;
  const out = [];
  for (const el of document.querySelectorAll("main :is(h1, h2, h3, p, li, dt, dd, a, button), footer :is(p, a, button), nav :is(a, button)")) {
    if (!el.textContent.trim() || el.closest('[aria-hidden="true"], .marquee')) continue;
    let scroller = false;
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) if (/auto|scroll/.test(getComputedStyle(a).overflowX)) scroller = true;
    const r = el.getBoundingClientRect();
    if (!scroller && r.width > 1 && r.right > edge + 0.5) out.push(`"${el.textContent.trim().slice(0, 28)}" reaches ${Math.round(r.right)} under the panel at ${Math.round(edge)}`);
  }
  return out.slice(0, 6);
}

const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: CHROME_ARGS });
let failures = 0;
try {
  for (const [width, height, kind] of VIEWPORTS) {
    const phone = kind === "phone";
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: phone ? 2 : 1, ...(phone ? { isMobile: true, hasTouch: true, userAgent: PHONE_UA } : {}) });
    const page = await context.newPage();
    page.setDefaultTimeout(180_000); // a busy machine is not a failure: shaders alone can block a page for half a minute
    const problems = [];
    page.on("console", (m) => (m.type() === "error" || m.type() === "warning") && !driverNote(m.text()) && problems.push(`console ${m.type()}: ${m.text().slice(0, 160)}`));
    page.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
    const label = `${width}×${height}`;

    await page.goto(`${url}/?edit=demo&tier=low`, { waitUntil: "load" });
    await page.waitForSelector('[role="region"][aria-label="Editor"]');
    await page.waitForTimeout(600);

    const entry = await page.evaluate(() => ({
      bars: [".site-header"].filter((s) => getComputedStyle(document.querySelector(s)).display !== "none"),
      editing: document.documentElement.hasAttribute("data-editing"),
      calm: document.documentElement.getAttribute("data-motion") === "calm",
      stored: localStorage.getItem("kb-calm"),
      buttons: [...document.querySelectorAll("[data-edit-panel]")].map((b) => b.dataset.editPanel),
    }));
    if (entry.bars.length) problems.push(`still shown while editing: ${entry.bars.join()}`);
    if (!entry.editing) problems.push("html[data-editing] missing");
    if (!entry.calm) problems.push("the site is not in calm mode while editing");
    if (entry.stored !== null) problems.push(`edit mode stored the calm setting (${entry.stored})`);
    if (entry.buttons.join() !== PANELS.join()) problems.push(`edit buttons ${entry.buttons.join()} (expected ${PANELS.join()})`);
    for (const p of await page.evaluate(unseenText, { root: "main" })) problems.push(`preview: ${p}`);
    for (const p of [...(await page.evaluate(audit, { TAP_MIN, rootSelector: BAR })), ...(await page.evaluate(crowdedBar, { root: BAR }))]) problems.push(`edit bar: ${p}`);

    /** where the section's Edit button stands in the window, once it stands still */
    const placeOf = async (panel) => {
      const top = () => page.evaluate((p) => Math.round(document.querySelector(`[data-edit-panel="${p}"]`).getBoundingClientRect().top), panel);
      let last = await top();
      for (let i = 0; i < 40; i++) {
        await page.waitForTimeout(100);
        const now = await top();
        if (now === last) break;
        last = now;
      }
      return last;
    };
    for (const panel of [...PANELS, "site"]) {
      let place = 0;
      if (panel === "site") await page.click('[aria-label="Site settings"]');
      else {
        await page.evaluate((p) => document.querySelector(`[data-edit-panel="${p}"]`).scrollIntoView({ block: "center" }), panel);
        place = await placeOf(panel);
        await page.click(`[data-edit-panel="${panel}"]`);
      }
      await page.waitForSelector("#editor-panel", { state: "visible" });
      await page.waitForTimeout(250);
      if (panel !== "site" && width >= SIDE_PANEL_FROM) {
        const moved = (await placeOf(panel)) - place;
        // at either end of the page there is nothing left to scroll
        const atEnd = await page.evaluate((up) => (up ? scrollY < 1 : scrollY + innerHeight > document.documentElement.scrollHeight - 1), moved < 0);
        if (Math.abs(moved) > 8 && !atEnd) problems.push(`${panel} panel: its section moved ${moved} px when the form opened`);
      }
      for (const p of await page.evaluate(audit, { TAP_MIN, rootSelector: "#editor-panel" })) problems.push(`${panel} panel: ${p}`);
      if (width >= SIDE_PANEL_FROM) for (const p of await page.evaluate(underPanel)) problems.push(`${panel} panel: ${p}`);
      if (shots) await page.screenshot({ path: path.join(shots, `${width}x${height}-${panel}.png`) });
      await page.click('#editor-panel [data-close]');
      await page.waitForSelector("#editor-panel", { state: "detached" });
    }

    // Site settings: focus comes back to the Site button when the panel closes
    await page.click('[aria-label="Site settings"]');
    await page.waitForSelector("#editor-panel", { state: "visible" });
    await page.click("#editor-panel [data-close]");
    await page.waitForTimeout(200);
    if ((await page.evaluate(() => document.activeElement?.getAttribute("aria-label"))) !== "Site settings") problems.push("focus did not return to the Site button");

    // keyboard: Move up twice keeps hold of the same bullet
    await page.evaluate(() => document.querySelector('[data-edit-panel="experience"]').scrollIntoView({ block: "center" }));
    await page.click('[data-edit-panel="experience"]');
    await page.waitForSelector("#editor-panel", { state: "visible" });
    if (!phone) {
      // the wheel over the open panel scrolls the form, not the page behind it (smooth scrolling must let it through)
      await page.waitForTimeout(400);
      const scrolled = () => page.evaluate(() => ({ page: Math.round(window.scrollY), form: Math.round([...document.querySelectorAll("#editor-panel *")].reduce((m, el) => Math.max(m, el.scrollTop), 0)) }));
      const at = await scrolled();
      const box = await page.locator("#editor-panel").boundingBox();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.wheel(0, 400);
      await page.waitForTimeout(500);
      const now = await scrolled();
      if (now.form <= at.form) problems.push("the wheel over the panel does not scroll the form");
      if (Math.abs(now.page - at.page) > 2) problems.push(`the wheel over the panel scrolls the page (${at.page} → ${now.page})`);
    }
    const roleCard = '#editor-panel ol > li:first-child';
    const third = await page.inputValue(`${roleCard} [aria-label="Bullets"] ol > li:nth-child(3) textarea`);
    await page.focus(`${roleCard} [aria-label="Move bullet 3 up"]`);
    await page.keyboard.press("Enter");
    await page.waitForTimeout(120);
    await page.keyboard.press("Enter");
    await page.waitForTimeout(120);
    const firstNow = await page.inputValue(`${roleCard} [aria-label="Bullets"] ol > li:nth-child(1) textarea`);
    if (firstNow !== third) problems.push("keyboard Move up twice did not keep hold of the moved bullet");

    // holding Backspace in an empty tag field removes one chip, not all of them
    const chips = `${roleCard} button[aria-label^="Remove "]:not([aria-label^="Remove bullet"]):not([aria-label^="Remove role"])`;
    const chipCount = await page.locator(chips).count();
    await page.focus(`${roleCard} input[placeholder="Add…"]`);
    await page.keyboard.down("Backspace");
    await page.keyboard.down("Backspace");
    await page.keyboard.down("Backspace");
    await page.keyboard.up("Backspace");
    if ((await page.locator(chips).count()) !== chipCount - 1) problems.push(`held Backspace removed ${chipCount - (await page.locator(chips).count())} chips`);

    // Undo follows its entry: remove a bullet of the second role, move that role up, undo there
    const second = '#editor-panel ol > li:nth-child(2)';
    const secondCompany = await page.inputValue(`${second} input >> nth=0`);
    const secondBullets = await page.locator(`${second} [aria-label="Bullets"] ol > li textarea`).count();
    await page.click(`${second} [aria-label="Remove bullet 1"]`);
    await page.click(`${second} [aria-label="Move role 2 up"]`);
    await page.waitForTimeout(150);
    const firstCompany = await page.inputValue('#editor-panel ol > li:first-child input >> nth=0');
    if (firstCompany !== secondCompany) problems.push("Move role up did not move the role");
    const undoIn = await page.evaluate(() => [...document.querySelectorAll("#editor-panel ol > li")].findIndex((li) => li.querySelector(':scope > div [role="status"], :scope [role="status"]')));
    if (undoIn !== 0) problems.push(`the bullet's Undo shows in role ${undoIn + 1}, not with its role`);
    await page.click('#editor-panel ol > li:first-child [role="status"] button:has-text("Undo")').catch(() => problems.push("no Undo in the moved role"));
    await page.waitForTimeout(120);
    const restoredBullets = await page.locator('#editor-panel ol > li:first-child [aria-label="Bullets"] ol > li textarea').count();
    if (restoredBullets !== secondBullets) problems.push(`Undo put the bullet back in another role (${restoredBullets} vs ${secondBullets})`);

    // Undo does not survive Discard. Below 80rem the panel is a modal sheet: it closes before the bar can be used
    // (and its lists unmount), so the check is the desktop side panel's, which stays open beside the bar.
    await page.click('#editor-panel [aria-label="Remove role 2"]');
    const sheet = width < SIDE_PANEL_FROM;
    if (sheet) await page.click("#editor-panel [data-close]");
    if (await page.locator('[aria-label="Discard changes"]').isDisabled()) problems.push("Discard is off although a role was just removed");
    else {
      await page.click('[aria-label="Discard changes"]');
      await page.click('button:has-text("Discard")');
    }
    await page.waitForTimeout(200);
    if (!sheet) {
      if (await page.locator('#editor-panel [role="status"]:has-text("Removed")').count()) problems.push("an Undo row survived Discard");
      await page.click("#editor-panel [data-close]");
    }

    // add a role at the top and watch the page follow
    await page.evaluate(() => document.querySelector('[data-edit-panel="experience"]').scrollIntoView({ block: "center" }));
    await page.click('[data-edit-panel="experience"]');
    await page.waitForSelector("#editor-panel", { state: "visible" });
    await page.click('#editor-panel button:has-text("+ Add role")');
    await page.fill("#editor-panel ol li:first-child input >> nth=0", "Acme Labs");
    await page.waitForTimeout(500);
    const after = await page.evaluate(() => {
      const first = document.querySelector("#experience [data-entry]");
      // as it is read out: the stamp lays a second copy of the name over the first, hidden from screen readers
      const company = first?.querySelector("[data-company]")?.cloneNode(true);
      for (const copy of company?.querySelectorAll('[aria-hidden="true"]') ?? []) copy.remove();
      return {
        company: company?.textContent?.trim(),
        index: first?.querySelector("[data-index]")?.textContent?.trim(),
        annotation: document.querySelector("#experience .sheet-header__note")?.textContent?.trim(),
        companies: [...document.querySelectorAll("#about li")]
          .filter((li) => /Compan/.test(li.textContent))
          .map((li) => [...li.children].map((c) => (c.querySelector(".sr-only") ?? c).textContent.trim()).join(""))[0],
        status: document.querySelector('[role="region"][aria-label="Editor"] [role="status"]')?.textContent?.trim(),
      };
    });
    if (after.company !== "Acme Labs") problems.push(`new role shows "${after.company}"`);
    if (after.index !== "01") problems.push(`new role numbered ${after.index}`);
    if (after.annotation !== `${content.experience.length + 1} roles · ${since} — present`) problems.push(`annotation "${after.annotation}"`);
    if (after.companies?.replace(/ /g, "") !== `${companies.length}Companies${companyList}`.replace(/ /g, "")) problems.push(`companies stat "${after.companies}"`);
    if (!/^Demo · \d+ changes? · \d+ to fix · nothing is published$/.test(after.status ?? "")) problems.push(`status "${after.status}"`);
    await page.click('#editor-panel [data-close]');

    if (shots) await page.screenshot({ path: path.join(shots, `${width}x${height}-after-add.png`) });

    // the draft survives a reload; Discard returns to the published content
    await page.waitForTimeout(600);
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForSelector('dialog[open][aria-label="Unpublished changes"]', { timeout: 8000 }).catch(() => problems.push("no restore dialog after a reload"));
    const choice = await page.evaluate(() => {
      const d = document.querySelector('dialog[open][aria-label="Unpublished changes"]');
      const b = d?.getBoundingClientRect();
      return { modal: d?.matches(":modal") ?? false, off: b ? [b.left - (window.innerWidth - b.right), b.top - (window.innerHeight - b.bottom)].map(Math.round) : [] };
    });
    if (!choice.modal) problems.push("the restore choice is not a modal dialog (edits around it would not be saved)");
    if (choice.off.some((d) => Math.abs(d) > 2)) problems.push(`the restore choice is not centred (off by ${choice.off.join(" and ")} px)`);
    if (shots) await page.screenshot({ path: path.join(shots, `${width}x${height}-restore.png`) });
    await page.click('dialog[aria-label="Unpublished changes"] button:has-text("Restore")').catch(() => {});
    await page.waitForTimeout(300);
    const restored = await page.evaluate(() => document.querySelector("#experience [data-company]")?.textContent ?? "");
    if (!restored.includes("Acme Labs")) problems.push("restore did not bring the draft back");
    await page.click('[aria-label="Discard changes"]');
    for (const p of await page.evaluate(crowdedBar, { root: BAR })) problems.push(`edit bar, Discard asked: ${p}`);
    if (shots) await page.screenshot({ path: path.join(shots, `${width}x${height}-discard.png`) });
    await page.click('button:has-text("Discard")');
    await page.waitForTimeout(300);
    const discarded = await page.evaluate(() => document.querySelector("#experience [data-company]")?.textContent ?? "");
    if (!discarded.includes(content.experience[0].company)) problems.push(`after Discard the first role is "${discarded.trim()}"`);

    // the longest allowed content, offered back as a draft: it must fit the page, and the page beside an open panel
    const longest = readFileSync("src/data/fixtures/content.max.json", "utf8");
    await page.waitForTimeout(500);
    await page.evaluate(([key, draft]) => localStorage.setItem(key, JSON.stringify({ base: "demo", savedAt: new Date().toISOString(), draft: JSON.parse(draft) })), [`${EDITOR_SITE.id}:draft:v1`, longest]);
    await page.reload({ waitUntil: "load" });
    await page.click('dialog[aria-label="Unpublished changes"] button:has-text("Restore")');
    await page.waitForTimeout(600);
    const fits = async (where) => {
      for (const p of [...(await page.evaluate(findWide)), ...(await page.evaluate(cutText))]) problems.push(`longest content, ${where}: ${p}`);
    };
    await fits("no panel");
    if (shots) await page.screenshot({ path: path.join(shots, `${width}x${height}-longest.png`), fullPage: true });
    await page.evaluate(() => document.querySelector('[data-edit-panel="experience"]').scrollIntoView({ block: "center" }));
    await page.click('[data-edit-panel="experience"]');
    await page.waitForSelector("#editor-panel", { state: "visible" });
    await page.waitForTimeout(400);
    await fits("panel open");
    if (width >= SIDE_PANEL_FROM) for (const p of await page.evaluate(underPanel)) problems.push(`longest content: ${p}`);
    if (shots) await page.screenshot({ path: path.join(shots, `${width}x${height}-longest-panel.png`), fullPage: width >= SIDE_PANEL_FROM });

    await context.close();
    if (problems.length) {
      failures++;
      console.log(`FAIL ${label.padEnd(10)} ${problems.length} problem(s)`);
      for (const p of problems.slice(0, 40)) console.log(`       ${p}`);
    } else console.log(`ok   ${label}`);
  }
} finally {
  await browser.close();
}
console.log(failures ? `\nFAILED: ${failures} of ${VIEWPORTS.length} runs` : `\nall ${VIEWPORTS.length} runs clean`);
process.exit(failures ? 1 : 0);
