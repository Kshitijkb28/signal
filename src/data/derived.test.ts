import { describe, expect, it } from "vitest";
import snapshot from "@/data/fixtures/content.base.json";
import { CA_RULES } from "@/lib/board/ca";
import { hasGlyph } from "@/lib/board/bitmap-font";
import { LIMITS, type Content } from "./contract";
import { SECTION_ORDER, caConfigs, heroCtas, interludes, menuLinks, menuRows, meterFor, readoutLabel, seenIn } from "./derived";
import { content as published } from "./resume";
import { deriveView } from "./view";

/** the content as of the editor's first release, frozen: these tests pin the derivation, not today's content.json */
const content = snapshot as unknown as Content;
const view = deriveView(content);
const variant = (edit: (c: Content) => void) => {
  const c = structuredClone(content);
  edit(c);
  return deriveView(c);
};
const words = (v: typeof view) => SECTION_ORDER.map((id) => interludes(v)[id].word);
/** the entries that mention a skill, by name */
const seen = (v: typeof view, skill: string) => {
  const table = seenIn(v);
  return v.skills.flatMap((g, i) => g.items.flatMap((item, j) => (item === skill ? table[i][j].map((r) => r.label) : [])));
};

describe("what the machine makes of the content", () => {
  it("spells the six interludes from the data", () => {
    expect(words(view)).toEqual(["3+ YRS", "2 COMPANIES", "3 PRODUCTS", "16 SKILLS", "B.TECH", "LET'S BUILD"]);
    expect(interludes(view).stack.id).toBe("gap-stack");
  });

  it("spells the year when the facts name no short degree", () => {
    const degree = (edit: (c: Content) => void) => interludes(variant(edit)).education.word;
    expect(degree((c) => (c.facts = c.facts.filter((f) => f.label !== "Degree")))).toBe("CLASS OF 2023");
    expect(degree((c) => (c.facts = [{ label: "Degree", value: "Bachelor of Technology" }]))).toBe("CLASS OF 2023");
    expect(
      degree((c) => {
        c.facts = [{ label: "Focus", value: "Backend" }];
        c.education[0] = { ...c.education[0], start: "2025", end: "present" };
      }),
    ).toBe("SINCE 2025");
  });

  it("spells today's interludes with the machine's own glyphs", () => {
    for (const word of words(deriveView(published))) for (const ch of word) expect(hasGlyph(ch), `${ch} in ${word}`).toBe(true);
  });

  it("cross-references skills against the résumé's own tags, whatever their case", () => {
    expect(seen(view, "PHP")).toEqual(["Mind2web LLP"]);
    expect(seen(view, "Node.js")).toEqual(["Mind2web LLP", "Service Points"]);
    expect(seen(view, "PostgreSQL")).toEqual(["Yot Ecommerce"]);
    expect(seen(view, "React")).toEqual([]);
    expect(
      seen(
        variant((c) => {
          c.projects[0].tags = ["react"];
        }),
        "React",
      ),
    ).toEqual(["Yot Ecommerce"]);
    // a skill named like an object's own method is a skill like any other
    expect(
      seen(
        variant((c) => {
          c.skills[0].items = ["constructor"];
        }),
        "constructor",
      ),
    ).toEqual([]);
  });

  it("gives every project a distinct automaton rule, up to the most projects allowed", () => {
    const most = Array.from({ length: LIMITS.projects.max }, (_, i) => ({ name: `Project ${i}`, tags: ["Python"] }));
    for (const projects of [view.projects, deriveView(published).projects, most]) {
      const rules = caConfigs(projects).map((c) => c.rule);
      expect(new Set(rules).size).toBe(projects.length);
      for (const r of rules) expect(CA_RULES).toContain(r);
    }
    expect(caConfigs(view.projects)[0].caption).toMatch(/^ELEMENTARY CA · RULE \d+ · SEED "YOT ECOMMERCE"$/);
  });

  it("fills the dot meters: 67.4 % as 16 + 0.85, 64 % as 16, 100 % as all 25", () => {
    expect([67.4, 64, 100, 0].map(meterFor).map((m) => [m.full, m.partial])).toEqual([
      [16, 0.85],
      [16, 0],
      [25, 0],
      [0, 0],
    ]);
  });

  it("points the hero's buttons at the projects, the email and the résumé", () => {
    expect(heroCtas({ email: "a@b.co", resumePdf: "/Resume.pdf" }).map((c) => [c.key, c.href])).toEqual([
      ["1", "#projects"],
      ["2", "mailto:a@b.co"],
      ["3", "/Resume.pdf"],
    ]);
  });

  it("labels the readout and the menu", () => {
    expect(readoutLabel("top")).toBe("00 HOME");
    expect(readoutLabel("experience")).toBe("02 EXPERIENCE");
    expect(menuRows.map((r) => r.index)).toEqual(["00", "01", "02", "03", "04", "05", "06"]);
    expect(menuLinks.map((l) => l.href)).toEqual([published.profile.resumePdf, published.links.linkedin.href, published.links.github.href, `mailto:${published.profile.email}`]);
  });
});
