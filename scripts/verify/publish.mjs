#!/usr/bin/env node
/**
 * publish.mjs — the editor's GitHub flow against a scripted api.github.com (Playwright intercepts every request, so
 * nothing reaches GitHub), on two phones, a tablet and a desktop, in a normal build (no demo flag):
 *   - a visitor gets no Edit button, `?edit=demo` does nothing, and the editor chunk is never fetched
 *   - `?edit` asks for a token; a rejected token shows GitHub's reason; a good one loads content.json from the branch head
 *   - after an edit, Publish lists the change and writes one commit: blobs → tree → commit → ref (force: false), with
 *     the draft serialized as content.json; the edit bar then follows the run to "Live ✓", or to a failed build
 *   - in every one of those states the bar's texts are whole and clear of its buttons, and both dialogs fit
 *   - the token is kept for this tab only (sessionStorage), which then shows "Edit" on the page; Sign out removes it
 *   - on phones: when the editor's files do not come (no network, renamed by a deploy), one reload, then a button that
 *     says so and fits; it opens the editor again once they do
 *
 * The same file in the three sites that carry the editor. Usage: node scripts/verify/publish.mjs <url> [--viewports=390x844,1440x900] [--shots=dir]
 */
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";
import { EDITOR_SITE } from "../../src/lib/editor-site.ts";
import { crowdedBar, cutText, findWide, smallTargets } from "./audit.mjs";
import { CHROME, CHROME_ARGS, PHONE_UA, driverNote } from "./chrome.mjs";

const args = process.argv.slice(2);
const url = (args.find((a) => !a.startsWith("--")) ?? "http://localhost:3200").replace(/\/$/, "");
const onlyViewports = args.find((a) => a.startsWith("--viewports="))?.slice("--viewports=".length).split(",");
const shots = args.find((a) => a.startsWith("--shots="))?.slice("--shots=".length);
if (shots) mkdirSync(shots, { recursive: true });
const VIEWPORTS = [
  [320, 568, "phone"],
  [390, 844, "phone"],
  [768, 1024, "tablet"],
  [1440, 900, "desktop"],
].filter(([w, h]) => !onlyViewports || onlyViewports.includes(`${w}x${h}`));
const REPO = `/repos/${EDITOR_SITE.repo}`;
const BAR = '[role="region"][aria-label="Editor"]';
/** the site's own top bar, as `crowdedBar` and `smallTargets` want it */
const TOP_BAR = { root: ":is([data-topbar], .site-header)", min: 44 };
const contentText = readFileSync("src/data/content.json", "utf8");
const b64 = (s) => Buffer.from(s, "utf8").toString("base64");

/** A scripted GitHub: answers by method + path, remembers every call and the content of each blob written. */
function mockGitHub(page) {
  const calls = [];
  const blobs = [];
  /** the branch head is commit c1, then c2, … : one more with every publish */
  let head = 1;
  let runChecks = 0;
  const gh = {
    calls,
    blobs,
    /** how the deploy run ends */
    outcome: "success",
    install: () =>
      page.route("https://api.github.com/**", async (route) => {
        const req = route.request();
        const u = new URL(req.url());
        const key = `${req.method()} ${u.pathname.replace(REPO, "")}${u.search}`;
        const body = req.postData() ? JSON.parse(req.postData()) : undefined;
        calls.push({ key, body, auth: req.headers()["authorization"] });
        const json = (status, data) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(data), headers: { "access-control-allow-origin": "*" } });
        if (req.headers()["authorization"] === "Bearer bad-token") return json(401, { message: "Bad credentials" });
        if (key === "GET /git/ref/heads/main") return json(200, { object: { sha: `c${head}` } });
        if (key === `GET /contents/src/data/content.json?ref=c${head}`) return json(200, { sha: blobs.length ? `b${blobs.length}` : "f1", encoding: "base64", content: b64(blobs.at(-1)?.content ?? contentText) });
        if (key === "POST /git/blobs") {
          blobs.push(body);
          return json(201, { sha: `b${blobs.length}` });
        }
        if (key === `GET /git/commits/c${head}`) return json(200, { tree: { sha: `t${head}` } });
        if (key === "POST /git/trees") return json(201, { sha: `t${head + 1}` });
        if (key === "POST /git/commits") return json(201, { sha: `c${head + 1}` });
        if (key === "PATCH /git/refs/heads/main") {
          head++;
          runChecks = 0;
          return json(200, { object: { sha: `c${head}` } });
        }
        if (key.startsWith(`GET /actions/runs?head_sha=c${head}&`)) {
          const done = ++runChecks > 1;
          return json(200, { workflow_runs: [{ status: done ? "completed" : "in_progress", conclusion: done ? gh.outcome : null, html_url: `https://github.com/${EDITOR_SITE.repo}/actions/runs/${head}` }] });
        }
        if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" } });
        return json(404, { message: `unscripted ${key}` });
      }),
  };
  return gh;
}

const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: CHROME_ARGS });
let failures = 0;
try {
  for (const [width, height, kind] of VIEWPORTS) {
    const phone = kind === "phone";
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, ...(phone ? { isMobile: true, hasTouch: true, userAgent: PHONE_UA } : {}) });
    const page = await context.newPage();
    page.setDefaultTimeout(180_000); // a busy machine is not a failure: shaders alone can block a page for half a minute
    const problems = [];
    let blocked = false; // the editor's files are being refused on purpose
    page.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
    page.on("console", (m) => {
      // the rejected-token step logs the 401 the browser saw; anything else is a problem
      if ((m.type() === "error" || m.type() === "warning") && !/401|Unauthorized/.test(m.text()) && !(blocked && /ERR_FAILED/.test(m.text())) && !driverNote(m.text())) problems.push(`console ${m.type()}: ${m.text().slice(0, 160)}`);
    });
    const gh = mockGitHub(page);
    await gh.install();
    const shot = async (name) => shots && (await page.screenshot({ path: path.join(shots, `${width}x${height}-${name}.png`) }));
    /** the edit bar as it stands: nothing cut, nothing over anything else, every control ≥ 44 × 44 px */
    const bar = async (state) => {
      for (const p of [...(await page.evaluate(crowdedBar, { root: BAR })), ...(await page.evaluate(smallTargets, { min: 44, root: BAR }))]) problems.push(`edit bar, ${state}: ${p}`);
      await shot(`bar-${state.replaceAll(" ", "-")}`);
    };
    /** an open dialog: in the middle of the window, its text whole, its controls ≥ 44 × 44 px (a link inside a sentence may be smaller) */
    const dialog = async (name) => {
      const off = await page.evaluate(() => {
        const r = document.querySelector("dialog[open]").getBoundingClientRect();
        return [r.left - (window.innerWidth - r.right), r.top - (window.innerHeight - r.bottom)].map(Math.round);
      });
      if (off.some((d) => Math.abs(d) > 2)) problems.push(`${name}: not centred (off by ${off.join(" and ")} px)`);
      const inside = { root: "dialog[open]", min: 44 };
      const found = [...(await page.evaluate(findWide, inside)), ...(await page.evaluate(cutText, inside)), ...(await page.evaluate(smallTargets, inside)).filter((p) => !p.startsWith("a "))];
      for (const p of found) problems.push(`${name}: ${p}`);
      await shot(name.replaceAll(" ", "-"));
    };
    /** the owner's button on the page itself: in the window, its words whole, nothing over it or the top bar's links */
    const fits = async (button, name) => {
      const off = await button.evaluate((el) => {
        const b = el.getBoundingClientRect();
        const out = [];
        if (b.left < 0 || b.top < 0 || b.right > window.innerWidth || b.bottom > window.innerHeight) out.push("leaves the window");
        if (el.scrollWidth > el.clientWidth + 1) out.push("cuts its words");
        if ([0.05, 0.5, 0.95].some((x) => !el.contains(document.elementFromPoint(b.left + b.width * x, b.top + b.height / 2)))) out.push("is covered");
        return out;
      });
      for (const p of [...off, ...(await page.evaluate(crowdedBar, { ...TOP_BAR, texts: false })), ...(await page.evaluate(smallTargets, TOP_BAR))]) problems.push(`"${name}" on the page: ${p}`);
      await shot(`page-${name.toLowerCase().replaceAll(/\W+/g, "-")}`);
    };
    /** those of these scripts that hold editor code: the validator's messages, the GitHub client */
    const withEditor = (urls) =>
      page.evaluate(async (list) => {
        const out = [];
        for (const u of list) {
          const text = await fetch(u).then((r) => r.text());
          if (/must be a whole number|not a time zone|api\.github\.com/.test(text)) out.push(u);
        }
        return out;
      }, urls);
    const says = (words) => page.waitForFunction(([root, w]) => (document.querySelector(`${root} [role="status"]`)?.textContent ?? "").includes(w), [BAR, words]).catch(() => problems.push(`the edit bar never said "${words}"`));
    const setYear = async (year) => {
      await page.click('[aria-label="Site settings"]');
      await page.waitForSelector("#editor-panel", { state: "visible" });
      await page.locator('#editor-panel input[type="number"]').fill(year);
      await page.click("#editor-panel [data-close]");
    };

    // a visitor: no Edit, no editor chunk, `?edit=demo` ignored in a normal build
    await page.goto(`${url}/?edit=demo&tier=low`, { waitUntil: "networkidle" });
    await page.waitForTimeout(800);
    const visitor = await page.evaluate(() => ({
      edit: !!document.querySelector('[aria-label="Edit this site"]'),
      bar: !!document.querySelector('[role="region"][aria-label="Editor"]'),
      editing: document.documentElement.hasAttribute("data-editing"),
    }));
    if (visitor.edit || visitor.bar || visitor.editing) problems.push(`visitor sees the editor ${JSON.stringify(visitor)}`);
    const scriptsHere = () => page.evaluate(() => performance.getEntriesByType("resource").map((e) => e.name).filter((n) => /\.js/.test(n)));
    const visitorScripts = await scriptsHere();
    // nothing a visitor downloads carries the validator (its messages) or the GitHub client
    const leaked = await withEditor(visitorScripts);
    if (leaked.length) problems.push(`visitor chunks carry editor code: ${leaked.map((u) => u.split("/").pop()).join(", ")}`);

    // the owner: ?edit → sign in
    await page.goto(`${url}/?edit&tier=low`, { waitUntil: "networkidle" });
    await page.waitForSelector("#editor-token");
    await dialog("sign-in dialog");
    const editorFiles = await withEditor((await scriptsHere()).filter((n) => !visitorScripts.includes(n)));
    if (!editorFiles.length) problems.push("opening edit mode fetched no extra chunk (is the editor in the visitor bundle?)");
    await page.fill("#editor-token", "bad-token");
    await page.click('button:has-text("Sign in")');
    await page.waitForSelector("#editor-token-msg");
    await page.waitForTimeout(400);
    const rejected = await page.textContent("#editor-token-msg");
    if (!/did not accept the token/.test(rejected ?? "")) problems.push(`bad token message: "${rejected}"`);
    await dialog("rejected token");
    await page.fill("#editor-token", "good-token");
    await page.click('button:has-text("Sign in")');
    await page.waitForSelector(BAR);
    const stored = await page.evaluate(() => ({ session: sessionStorage.getItem("portfolio:gh-token"), local: localStorage.getItem("portfolio:gh-token") }));
    if (stored.session !== "good-token" || stored.local !== null) problems.push(`token kept as ${JSON.stringify(stored)} (expected this tab only)`);

    await bar("no changes");

    // edit: the © year in Site settings (a wrong one blocks Publish), then publish
    await setYear("1");
    if (!(await page.locator('[aria-label="Publish"]').isDisabled())) problems.push("Publish is on although a field is wrong");
    await bar("one to fix");
    await setYear("2027");
    await page.click('[aria-label="Publish"]');
    await page.waitForSelector('dialog[aria-labelledby="editor-publish-title"]');
    await dialog("publish dialog");
    const listed = await page.textContent('dialog[aria-labelledby="editor-publish-title"] ul');
    if (!/Edited site settings/.test(listed ?? "")) problems.push(`publish dialog lists "${listed}"`);
    await page.click('dialog[aria-labelledby="editor-publish-title"] button:has-text("Publish")');
    await says("building the site");
    await bar("building");
    await says("Live ✓");
    if (!(await page.locator(`${BAR} button:has-text("Reload")`).count())) problems.push("no Reload beside Live ✓");
    await bar("live");
    // the next edit brings the counts back
    await setYear("2028");
    const line = await page.textContent(`${BAR} [role="status"]`);
    if (!/^1 change$/.test(line?.trim() ?? "")) problems.push(`after a further edit the bar says "${line}"`);

    const writes = gh.calls.filter((c) => !c.key.startsWith("GET")).map((c) => c.key);
    if (writes.join(" | ") !== "POST /git/blobs | POST /git/trees | POST /git/commits | PATCH /git/refs/heads/main") problems.push(`writes: ${writes.join(" | ")}`);
    const published = gh.blobs[0]?.content ? JSON.parse(gh.blobs[0].content) : null;
    if (published?.site?.year !== 2027) problems.push(`committed content.json year ${published?.site?.year}`);
    if (gh.blobs[0]?.content !== `${JSON.stringify({ ...JSON.parse(contentText), site: { ...JSON.parse(contentText).site, year: 2027 } }, null, 2)}\n`) problems.push("committed content.json is not canonical (key order / indent / newline)");
    const ref = gh.calls.find((c) => c.key === "PATCH /git/refs/heads/main");
    if (ref?.body?.force !== false) problems.push(`ref update force=${ref?.body?.force}`);
    const commit = gh.calls.find((c) => c.key === "POST /git/commits");
    if (commit?.body?.message !== "content: Edited site settings") problems.push(`commit message "${commit?.body?.message}"`);
    if (gh.calls.some((c) => c.auth !== "Bearer good-token" && c.auth !== "Bearer bad-token")) problems.push("a GitHub call went without the token");

    // a second publish builds on the first; when its build fails, the bar says so and leads to the run
    gh.outcome = "failure";
    await page.click('[aria-label="Publish"]');
    await page.click('dialog[aria-labelledby="editor-publish-title"] button:has-text("Publish")');
    await says("The build failed");
    await bar("failed build");
    if (!(await page.locator(`${BAR} a[href$="/actions/runs/3"]`).count())) problems.push("no link to the failed run");
    const parents = gh.calls.filter((c) => c.key === "POST /git/commits").map((c) => c.body.parents.join());
    if (parents.join(" | ") !== "c1 | c2") problems.push(`commits built on ${parents.join(" | ")} (expected c1 | c2)`);

    // a signed-in browser shows Edit; Sign out removes the token
    await page.goto(`${url}/?tier=low`, { waitUntil: "networkidle" });
    await page.waitForTimeout(500);
    const edit = page.locator('[aria-label="Edit this site"]');
    if (!(await edit.count())) problems.push("no Edit button for the signed-in browser");
    await fits(edit, "Edit");
    if (phone) {
      let hold = true;
      const theirs = (u) => editorFiles.includes(u.href);
      const refuse = async (route) => {
        while (hold) await new Promise((done) => setTimeout(done, 50));
        await route.abort();
      };
      blocked = true;
      await page.route(theirs, refuse);
      await edit.click();
      await page.waitForSelector('button:has-text("Edit…")');
      await fits(edit, "Edit, loading");
      const again = page.waitForEvent("load");
      hold = false;
      await again; // one reload by itself, for files that a deploy renamed
      await edit.click();
      const failed = page.locator('button:has-text("failed to load")');
      await failed.waitFor();
      await fits(failed, "Editor failed to load");
      await page.unroute(theirs, refuse);
      await Promise.all([page.waitForEvent("load"), failed.click()]);
      blocked = false;
    }
    await edit.click();
    await page.waitForSelector(BAR);
    await says("still building your last publish"); // the repository is ahead of the page on screen
    await bar("ahead of the site");
    await page.click('[aria-label="Sign out of editing on this device"]');
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(500);
    if (await page.evaluate(() => sessionStorage.getItem("portfolio:gh-token") ?? localStorage.getItem("portfolio:gh-token"))) problems.push("Sign out kept the token");
    if (await page.locator('[aria-label="Edit this site"]').count()) problems.push("Edit still shown after Sign out");

    await context.close();
    const label = `${width}×${height}`;
    if (problems.length) {
      failures++;
      console.log(`FAIL ${label.padEnd(10)} ${problems.length} problem(s)`);
      for (const p of problems) console.log(`       ${p}`);
    } else console.log(`ok   ${label}`);
  }
} finally {
  await browser.close();
}
console.log(failures ? `\nFAILED: ${failures} of ${VIEWPORTS.length} runs` : `\nall ${VIEWPORTS.length} runs clean`);
process.exit(failures ? 1 : 0);
