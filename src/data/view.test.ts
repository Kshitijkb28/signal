import { describe, expect, it } from "vitest";
import snapshot from "@/data/fixtures/content.base.json";
import type { Content } from "./schema";
import { captionList, defaultDomain, defaultInitial, deriveView, formatPeriod, formatYears, phoneHref, scorePercent } from "./view";

/** the content as of the editor's first release, frozen: these tests pin the derivation, not today's content.json */
const content = snapshot as unknown as Content;
const view = deriveView(content);

/** A deep copy of the committed content to vary one thing at a time. */
const variant = (edit: (c: Content) => void): Content => {
  const c = structuredClone(content);
  edit(c);
  return c;
};

describe("deriveView — today's strings, derived instead of typed", () => {
  it("numbers and dates the experience entries", () => {
    expect(view.experience.map((j) => [j.index, j.period])).toEqual([
      ["01", "Jan 2026 – Present"],
      ["02", "Aug 2023 – Oct 2025"],
    ]);
  });

  it("numbers and labels the projects", () => {
    expect(view.projects.map((p) => [p.index, p.domain])).toEqual([
      ["01", "fuse.systems"],
      ["02", "remodely.com"],
      ["03", "app.servicepoints.nl"],
    ]);
  });

  it("dates the education rows by year", () => {
    expect(view.education.map((e) => e.period)).toEqual(["2019 – 2023", "2018 – 2019"]);
  });

  it("writes the section annotations from the lists", () => {
    expect(view.sections.experience.annotation).toBe("2 roles · 2023 — present");
    expect(view.sections.projects.annotation).toBe("3 products · web & mobile");
    expect(deriveView(variant((c) => delete c.projectsNote)).sections.projects.annotation).toBe("3 products");
    // JavaScript is in two groups and counts once
    expect(view.sections.stack.annotation).toBe("16 skills · 5 groups");
    for (const id of ["about", "education", "contact"] as const) expect(view.sections[id].annotation).toBeUndefined();
  });

  it("keeps the section index, label and two-part title", () => {
    expect(Object.values(view.sections).map((s) => [s.id, s.index, s.label, s.title.join(" ")])).toEqual([
      ["about", "01", "About", "Full stack by trade."],
      ["experience", "02", "Experience", "Where I have shipped."],
      ["projects", "03", "Projects", "Selected work."],
      ["stack", "04", "Stack", "Tools I reach for."],
      ["education", "05", "Education", "Where it started."],
      ["contact", "06", "Contact", "Let's build something."],
    ]);
  });

  it("counts the stats and lists their captions", () => {
    expect(view.stats).toEqual([
      { value: 3, suffix: "+ yrs", label: "Hands-on experience" },
      { value: 2, suffix: "", label: "Companies", caption: "Ethara AI · Mind2web LLP" },
      { value: 3, suffix: "", label: "Products", caption: "Yot Ecommerce · Remodely · Service Points" },
    ]);
  });

  it("takes Now from the current role", () => {
    expect(view.profile.latest).toEqual({ label: "Now", current: true, role: "Software Engineer", company: "Ethara AI", href: "https://www.ethara.ai/" });
  });

  it("builds the phone link and the percentages for the education meters", () => {
    expect(view.profile.phoneHref).toBe("tel:+919729916844");
    expect(view.education.map((e) => [e.score, e.scorePercent])).toEqual([
      ["67.4%", 67.4],
      ["64%", 64],
    ]);
  });
});

describe("deriveView — what changes when the content does", () => {
  it("adds a role at the top: renumbers, recounts, moves Now", () => {
    const v = deriveView(
      variant((c) => {
        c.experience[0].end = "2026-09";
        c.experience.unshift({
          id: "acme",
          company: "Acme Labs",
          href: "https://acme.dev",
          location: "Remote",
          role: "Staff Engineer",
          start: "2026-10",
          end: "present",
          bullets: ["Leads the platform team."],
          tags: [],
        });
      }),
    );
    expect(v.experience.map((j) => j.index)).toEqual(["01", "02", "03"]);
    expect(v.sections.experience.annotation).toBe("3 roles · 2023 — present");
    expect(v.stats[1]).toEqual({ value: 3, suffix: "", label: "Companies", caption: "Acme Labs · Ethara AI · Mind2web LLP" });
    expect(v.profile.latest).toEqual({ label: "Now", current: true, role: "Staff Engineer", company: "Acme Labs", href: "https://acme.dev" });
  });

  it("says Latest, with the role that ended last, when none is current, and closes the range on the last year", () => {
    const v = deriveView(variant((c) => (c.experience[0].end = "2026-09")));
    expect(v.profile.latest).toEqual({ label: "Latest", current: false, role: "Software Engineer", company: "Ethara AI", href: "https://www.ethara.ai/" });
    expect(v.sections.experience.annotation).toBe("2 roles · 2023 — 2026");
    // by date, not by the order on the page
    const reordered = deriveView(
      variant((c) => {
        c.experience[0].end = "2026-09";
        c.experience.reverse();
      }),
    );
    expect(reordered.profile.latest.company).toBe("Ethara AI");
  });

  it("uses the singular for one of a kind", () => {
    const v = deriveView(
      variant((c) => {
        c.experience.splice(1);
        c.projects.splice(1);
        c.skills.splice(1);
        c.skills[0].items.splice(1);
      }),
    );
    expect(v.sections.experience.annotation).toBe("1 role · 2026 — present");
    expect(v.sections.projects.annotation).toBe("1 product · web & mobile");
    expect(v.sections.stack.annotation).toBe("1 skill · 1 group");
  });

  it("counts a company once even with two roles there", () => {
    const v = deriveView(variant((c) => c.experience.push({ ...c.experience[1], id: "mind2web-intern", role: "Intern" })));
    expect(v.stats[1].value).toBe(2);
  });

  it("prefers an explicit domain", () => {
    const v = deriveView(variant((c) => Object.assign(c.projects[0], { domain: "fuse.systems/shop" })));
    expect(v.projects[0].domain).toBe("fuse.systems/shop");
  });

  it("leaves out what has no value: no website, no phone, no score", () => {
    const v = deriveView(
      variant((c) => {
        delete (c.experience[0] as { href?: string }).href;
        delete (c.projects[0] as { href?: string }).href;
        delete (c.profile as { phone?: string }).phone;
        delete (c.education[0] as { score?: string }).score;
      }),
    );
    expect(v.projects[0].domain).toBeUndefined();
    expect(v.projects[0].href).toBeUndefined();
    expect(v.profile.latest).toEqual({ label: "Now", current: true, role: "Software Engineer", company: "Ethara AI" });
    expect(v.profile.phoneHref).toBeUndefined();
    expect([v.education[0].score, v.education[0].scorePercent]).toEqual([undefined, undefined]);
  });
});

describe("view helpers", () => {
  it("formats periods with an en dash", () => {
    expect(formatPeriod("2019-07", "2023-06")).toBe("Jul 2019 – Jun 2023");
    expect(formatPeriod("2026-01", "present")).toBe("Jan 2026 – Present");
    expect(formatYears("2019", "2023")).toBe("2019 – 2023");
    expect(formatYears("2025", "present")).toBe("2025 – Present");
    expect(formatYears("2023", "2023")).toBe("2023");
  });
  it("lists up to three names, then counts the rest", () => {
    expect(captionList(["A", "B", "C"])).toBe("A · B · C");
    expect(captionList(["A", "B", "C", "D", "E"])).toBe("A · B · C +2 more");
  });
  it("derives a glyph-safe initial and a bare domain", () => {
    expect(defaultInitial("yot ecommerce")).toBe("Y");
    expect(defaultInitial("#1 tracker")).toBe("1");
    expect(defaultInitial("—")).toBeNull();
    expect(defaultDomain("https://www.ethara.ai/careers")).toBe("ethara.ai");
    expect(defaultDomain("https://app.servicepoints.nl")).toBe("app.servicepoints.nl");
  });
  it("gives a meter to a percentage only", () => {
    expect(["67.4%", "100%", "0 %"].map((v) => scorePercent(v))).toEqual([67.4, 100, 0]);
    expect(["8.2 CGPA", "A+", "120%", "67.4", "", undefined].map((v) => scorePercent(v))).toEqual(Array(6).fill(undefined));
  });
  it("dials the digits of the number as shown, country code first", () => {
    expect(phoneHref("+91 97299 16844")).toBe("tel:+919729916844");
    expect(phoneHref("+1 (555) 010-9999")).toBe("tel:+15550109999");
  });
});
