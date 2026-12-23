/**
 * What the machine makes of the content: interlude words, SEEN IN cross-references, automaton rules and seeds, dot-meter
 * counts and menu rows. Nothing here is typed by hand, so an edit to the content reaches all of it. The first half is pure
 * (the sections and the in-page editor's preview call it with their view); the navigation at the end reads the published
 * content.
 */
import { withBase } from "@/lib/base";
import { CA_RULES, type CASpec } from "@/lib/board/ca";
import type { SectionId } from "@/lib/board/types";
import { fnv1a } from "@/lib/hash";
import { links, profile, sectionMeta } from "./resume";
import type { SiteView, ViewProfile } from "./view";

/** The page's headed sections, in order. */
export type SheetId = Exclude<SectionId, "top">;
export const SECTION_ORDER: readonly SheetId[] = ["about", "experience", "projects", "stack", "education", "contact"];

const upper = (s: string) => s.toUpperCase();

export interface Interlude {
  id: string;
  /** the word the board spells in the gap */
  word: string;
}

/** the longest degree that reads as one word on the board (12 glyphs ≈ a phone's width) */
const DEGREE_MAX = 12;

/** "B.TECH" when the facts name the degree in a word or two, else the year the course on top ends. */
function educationWord({ facts, education }: SiteView): string {
  const degree = facts
    .find((f) => f.label.trim().toLowerCase() === "degree")
    ?.value.split(",")[0]
    .trim();
  if (degree && degree.length <= DEGREE_MAX) return degree;
  const [{ start, end }] = education;
  return end === "present" ? `Since ${start}` : `Class of ${end}`;
}

/** The word the board spells in the gap BEFORE each sheet (docs/DESIGN.md §4.10). */
export function interludes(view: SiteView): Record<SheetId, Interlude> {
  const { stats, sections } = view;
  const words: Record<SheetId, string> = {
    about: `${stats[0].value}${stats[0].suffix}`, // 3+ YRS
    experience: `${stats[1].value} ${stats[1].label}`, // 2 COMPANIES
    projects: `${stats[2].value} ${stats[2].label}`, // 4 PRODUCTS
    stack: sections.stack.annotation?.split(" · ")[0] ?? sections.stack.label, // 43 SKILLS
    education: educationWord(view), // B.TECH
    contact: sections.contact.title[0], // LET'S BUILD
  };
  return Object.fromEntries(SECTION_ORDER.map((id) => [id, { id: `gap-${id}`, word: upper(words[id]) }])) as Record<SheetId, Interlude>;
}

export interface SeenIn {
  kind: "experience" | "project";
  id: string;
  label: string;
  /** in-page anchor of the entry (#experience-<id> / #project-<id>) */
  anchor: string;
}

/** Per skill group, per item: where the résumé itself mentions it (case-insensitive exact tag match). */
export function seenIn({ skills, experience, projects }: Pick<SiteView, "skills" | "experience" | "projects">): SeenIn[][][] {
  return skills.map((group) =>
    group.items.map((item) => {
      const key = item.toLowerCase();
      const has = (tags: readonly string[]) => tags.some((t) => t.toLowerCase() === key);
      return [
        ...experience.filter((e) => has(e.tags)).map((e): SeenIn => ({ kind: "experience", id: e.id, label: e.company, anchor: `#experience-${e.id}` })),
        ...projects.filter((p) => has(p.tags)).map((p): SeenIn => ({ kind: "project", id: p.id, label: p.name, anchor: `#project-${p.id}` })),
      ];
    }),
  );
}

export interface CAConfig extends CASpec {
  /** caption text: ELEMENTARY CA · RULE 90 · SEED "FLATFIT" */
  caption: string;
}

/** Automaton per project, in page order: RULES[fnv1a(tags) % n], taking the next free rule on a collision (docs/DESIGN.md §7.4). */
export function caConfigs(projects: readonly { name: string; tags: readonly string[] }[]): CAConfig[] {
  const taken = new Set<number>();
  return projects.map((p) => {
    const from = fnv1a(p.tags.join("|")) % CA_RULES.length;
    const order = CA_RULES.map((_, i) => CA_RULES[(from + i) % CA_RULES.length]);
    const rule = order.find((r) => !taken.has(r)) ?? order[0];
    taken.add(rule);
    return { rule, seed: fnv1a(p.name), caption: `ELEMENTARY CA · RULE ${rule} · SEED "${p.name.toUpperCase()}"` };
  });
}

export interface MeterSpec {
  /** fully filled discs out of 25 */
  full: number;
  /** 0–1 fill of the next disc (0 = none) */
  partial: number;
  total: 25;
}

/** 25-disc meter for a percentage: 67.4 → 16 full + 0.85; 64 → 16 full + 0. */
export function meterFor(percent: number): MeterSpec {
  return { full: Math.floor(percent / 4), partial: Math.round(((percent / 4) % 1) * 100) / 100, total: 25 };
}

export interface HeroCta {
  label: string;
  href: string;
  /** digit accelerator while the hero is in view */
  key: "1" | "2" | "3";
  variant: "ink" | "text";
  external?: boolean;
}

export function heroCtas({ email, resumePdf }: Pick<ViewProfile, "email" | "resumePdf">): HeroCta[] {
  return [
    { label: "View projects", href: "#projects", key: "1", variant: "ink" },
    { label: "Email", href: `mailto:${email}`, key: "2", variant: "ink" },
    { label: "Résumé (PDF)", href: withBase(resumePdf), key: "3", variant: "text", external: true },
  ];
}

// ---------------------------------------------------------------------------------- navigation (the published content)

export interface MenuRow {
  index: string;
  id: SectionId;
  label: string;
  href: string;
}

export const menuRows: MenuRow[] = [
  { index: "00", id: "top", label: "Home", href: "#top" },
  ...SECTION_ORDER.map((id) => ({ index: sectionMeta[id].index, id, label: sectionMeta[id].label, href: `#${id}` })),
];

export interface MenuLink {
  label: string;
  href: string;
  external?: boolean;
}

export const menuLinks: MenuLink[] = [
  { label: "Résumé (PDF)", href: withBase(profile.resumePdf), external: true },
  { label: links.linkedin.label, href: links.linkedin.href, external: true },
  { label: links.github.label, href: links.github.href, external: true },
  { label: profile.email, href: `mailto:${profile.email}` },
];

/** Readout text for a section: "00 HOME", "02 EXPERIENCE" … */
export function readoutLabel(id: SectionId): string {
  if (id === "top") return "00 HOME";
  const m = sectionMeta[id];
  return `${m.index} ${m.label.toUpperCase()}`;
}
