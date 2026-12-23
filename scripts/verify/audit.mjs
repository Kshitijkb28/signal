/**
 * Layout audits that run inside the page. `page.evaluate` sends each one over as source text, so none of them may use
 * anything outside its own body.
 */

/**
 * Elements whose box crosses the viewport's left or right edge, unless they sit in a scroller or clipped box that stays
 * inside it. Full-screen overlays that take no pointer (grain, cursor) are not layout. `below` (px, from the window's top)
 * leaves out what starts further down: entrances still wait there, off their final place. `ignore` (a selector) leaves out
 * what slides sideways by design; `root` (a selector) looks inside one element only.
 */
export function findWide({ below = Infinity, ignore = "", root = "body" } = {}) {
  const vw = document.documentElement.clientWidth;
  const overlay = (el) => {
    for (let a = el; a && a !== document.body; a = a.parentElement) {
      const cs = getComputedStyle(a);
      if (cs.position === "fixed" && cs.pointerEvents === "none") return true;
    }
    return false;
  };
  const out = [];
  for (const el of document.querySelectorAll(`${root} *`)) {
    if (el.closest("nextjs-portal, dialog:not([open])") || (ignore && el.closest(ignore))) continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0 || (r.width <= 1 && r.height <= 1)) continue; // a visually hidden element is not layout
    if ((r.right <= vw + 0.5 && r.left >= -0.5) || r.top >= below) continue;
    let contained = false;
    for (let a = el.parentElement; a && a !== document.body && !contained; a = a.parentElement) {
      if (getComputedStyle(a).overflowX === "visible") continue;
      const ar = a.getBoundingClientRect();
      contained = ar.left >= -0.5 && ar.right <= vw + 0.5;
    }
    if (contained || overlay(el)) continue;
    const cls = [...el.classList].slice(0, 2).join(".");
    out.push(`${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""}${cls ? `.${cls}` : ""} spans ${Math.round(r.left)}…${Math.round(r.right)} of ${vw}`);
  }
  return out.slice(0, 12);
}

/** Text that a clipping ancestor cuts off. A scroller can be scrolled to it, a moving ribbon (`.marquee`) brings it round, an ellipsis is deliberate: none of them counts. `below` and `root` as in `findWide`. */
export function cutText({ below = Infinity, root = "body" } = {}) {
  const out = new Set();
  const walker = document.createTreeWalker(document.querySelector(root), NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.data.trim();
    const el = node.parentElement;
    if (!text || !el || el.closest('script, style, noscript, nextjs-portal, [aria-hidden="true"], .marquee, dialog:not([open])')) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    const rects = [...range.getClientRects()].filter((r) => r.width >= 1 && r.height >= 1 && r.top < below);
    for (let a = el; rects.length && a && a !== document.body; a = a.parentElement) {
      const cs = getComputedStyle(a);
      if (/auto|scroll/.test(cs.overflowX + cs.overflowY)) break;
      if (cs.overflowX === "visible" && cs.overflowY === "visible") continue;
      const ar = a.getBoundingClientRect();
      if ((ar.width <= 1 && ar.height <= 1) || cs.textOverflow === "ellipsis") break;
      const cut = rects.find((r) => r.right > ar.right + 1 || r.left < ar.left - 1 || r.bottom > ar.bottom + r.height * 0.35 || r.top < ar.top - r.height * 0.35);
      if (cut) {
        out.add(`"${text.slice(0, 32)}" is cut off (${Math.round(cut.left)}…${Math.round(cut.right)} × ${Math.round(cut.top)}…${Math.round(cut.bottom)} in ${Math.round(ar.left)}…${Math.round(ar.right)} × ${Math.round(ar.top)}…${Math.round(ar.bottom)})`);
        break;
      }
    }
  }
  return [...out].slice(0, 12);
}

/** Visible interactive elements smaller than `min` × `min` (inline links by their padded box) within `root`. */
export function smallTargets({ min, root = "body" }) {
  const out = [];
  for (const el of document.querySelectorAll(`${root} :is(a[href], button, input, select, textarea, [role="button"])`)) {
    if (el.closest("nextjs-portal, dialog:not([open]), [inert]") || el.type === "checkbox") continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === "hidden" || cs.display === "none") continue;
    const boxes = cs.display === "inline" ? [...el.getClientRects()] : [el.getBoundingClientRect()];
    const w = Math.max(0, ...boxes.map((b) => b.width));
    const h = Math.max(0, ...boxes.map((b) => b.height));
    if (w === 0 || h === 0 || (w <= 1 && h <= 1)) continue;
    if (w + 0.5 < min || h + 0.5 < min) out.push(`${el.tagName.toLowerCase()} "${(el.getAttribute("aria-label") || el.textContent || el.placeholder || "").trim().slice(0, 30)}" is ${Math.round(w)}×${Math.round(h)}`);
  }
  return out.slice(0, 12);
}

/**
 * What is wrong with a bar of texts and controls: a piece outside the window, two pieces over each other, words that
 * leave their button or are cut (an ellipsis counts here: a status that reads "The build f…" says nothing). `texts: false`
 * looks at the controls alone.
 */
export function crowdedBar({ root, texts = true }) {
  const bar = document.querySelector(root);
  if (!bar) return [`no ${root}`];
  const vw = document.documentElement.clientWidth;
  const vh = window.innerHeight;
  const name = (el) => `"${(el.getAttribute("aria-label") || el.textContent).trim().slice(0, 40)}"`;
  const out = [];
  const pieces = [];
  for (const el of bar.querySelectorAll(texts ? "button, a, span" : "button, a")) {
    const control = el.matches("button, a");
    if (!control && (el.closest("button, a") || el.querySelector("button, a, span"))) continue;
    const box = el.getBoundingClientRect();
    if (box.width <= 1 || box.height <= 1 || getComputedStyle(el).visibility === "hidden") continue;
    const words = [...el.querySelectorAll("svg")].map((sign) => sign.getBoundingClientRect());
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const own = walk.currentNode.parentElement.getBoundingClientRect();
      if (own.width <= 1 || own.height <= 1) continue; // for screen readers only
      const range = document.createRange();
      range.selectNodeContents(walk.currentNode);
      words.push(...[...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0));
    }
    const piece = { el, left: Math.min(box.left, ...words.map((r) => r.left)), right: Math.max(box.right, ...words.map((r) => r.right)), top: box.top, bottom: box.bottom };
    if (getComputedStyle(el).overflowX !== "visible" && el.scrollWidth > el.clientWidth + 1) out.push(`${name(el)} is cut (${el.clientWidth} of ${el.scrollWidth} px)`);
    if (control && (piece.left < box.left - 1 || piece.right > box.right + 1)) out.push(`${name(el)}: its words leave the button`);
    if (piece.left < -0.5 || piece.right > vw + 0.5 || piece.top < -0.5 || piece.bottom > vh + 0.5) out.push(`${name(el)} leaves the window`);
    pieces.push(piece);
  }
  pieces.forEach((a, i) => {
    for (const b of pieces.slice(i + 1)) {
      const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (w > 1 && h > 1) out.push(`${name(a.el)} and ${name(b.el)} overlap (${Math.round(w)}×${Math.round(h)} px)`);
    }
  });
  return out;
}

/** Text within `root` that is still invisible (an entrance that never ran). `ignore` (a selector) leaves out what is hidden by design. */
export function unseenText({ root = "body", ignore = "" } = {}) {
  const out = [];
  for (const el of document.querySelectorAll(`${root} :is(h1, h2, h3, p, li, dt, dd, a, button)`)) {
    if (!el.textContent.trim() || el.closest('[aria-hidden="true"], [inert]') || (ignore && el.matches(ignore))) continue;
    const r = el.getBoundingClientRect();
    if (r.width <= 1 || r.height <= 1) continue;
    let opacity = 1;
    for (let a = el; a && a !== document.body; a = a.parentElement) opacity *= Number(getComputedStyle(a).opacity);
    if (opacity < 0.1) out.push(`"${el.textContent.trim().slice(0, 32)}" stays invisible`);
  }
  return out.slice(0, 8);
}
