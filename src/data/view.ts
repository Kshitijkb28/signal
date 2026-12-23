/**
 * What the page shows, derived from the content (the sections render it; the in-page editor previews a draft through it).
 * Pure: no DOM, no store. Numbering, date ranges, section annotations, stats and the Now / Latest role are computed here,
 * so adding a role or a project updates every place that mentions it.
 */
import { prettyUrl } from "@/lib/text";
import {
  TITLED_SECTIONS,
  defaultInitial,
  type Content,
  type EducationEntry,
  type EndMonth,
  type EndYear,
  type ExperienceEntry,
  type Fact,
  type ProjectEntry,
  type SkillGroupEntry,
  type TitledSectionId,
  type Year,
  type YearMonth,
} from "./contract";

export { defaultInitial };

/** The current role, or the most recent one when none runs to the present. */
export interface Latest {
  /** "Now" for a current role, "Latest" for a finished one */
  label: "Now" | "Latest";
  current: boolean;
  role: string;
  company: string;
  /** the company's website, when the role has one */
  href?: string;
}

export interface ViewProfile extends Readonly<Content["profile"]> {
  /** tel: link; absent without a phone number */
  phoneHref?: string;
  latest: Latest;
}

export interface ViewExperience extends ExperienceEntry {
  index: string;
  period: string;
}

export interface ViewProject extends ProjectEntry {
  index: string;
  /** the label beside the context and on the Visit button; absent without a website or an explicit label */
  domain?: string;
}

export interface ViewEducation extends EducationEntry {
  period: string;
  /** the score as a number for the dot meter, when it is a percentage ("67.4%" → 67.4) */
  scorePercent?: number;
}

export interface Stat {
  value: number;
  suffix: string;
  label: string;
  caption?: string;
}

export interface SectionMeta {
  id: TitledSectionId;
  index: string;
  label: string;
  /** the intro line under the header band, in two parts */
  title: [string, string];
  annotation?: string;
}

export interface SiteView {
  site: { url: string; name: string; title: string; description: string; year: number; keywords: readonly string[] };
  profile: ViewProfile;
  links: Content["links"];
  experience: ViewExperience[];
  projects: ViewProject[];
  skills: SkillGroupEntry[];
  education: ViewEducation[];
  facts: Fact[];
  stats: Stat[];
  sections: Record<TitledSectionId, SectionMeta>;
}

/** Labels of the headed sections; the two-digit index is their place on the page. */
export const SECTION_LABELS: Record<TitledSectionId, string> = {
  about: "About",
  experience: "Experience",
  projects: "Projects",
  stack: "Stack",
  education: "Education",
  contact: "Contact",
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const pad2 = (n: number) => String(n).padStart(2, "0");
const plural = (n: number, one: string, many = `${one}s`) => (n === 1 ? one : many);

/** "2026-01" → "Jan 2026" */
export function formatMonth(month: YearMonth): string {
  const [year, m] = month.split("-");
  return `${MONTHS[Number(m) - 1] ?? m} ${year}`;
}

/** "Jan 2026 – Present" (en dash, as on the résumé) */
export function formatPeriod(start: YearMonth, end: EndMonth): string {
  return `${formatMonth(start)} – ${end === "present" ? "Present" : formatMonth(end)}`;
}

/** "2019 – 2023" / "2025 – Present" / "2023" for education, which the résumé dates by year */
export function formatYears(start: Year, end: EndYear): string {
  return start === end ? start : `${start} – ${end === "present" ? "Present" : end}`;
}

/** "2023 — present" / "2023 — 2025" / "2025" over a list of date ranges (em dash, as in the section annotations). */
function yearSpan(ranges: readonly { start: YearMonth; end: EndMonth }[]): string {
  const first = Math.min(...ranges.map((r) => Number(r.start.slice(0, 4))));
  if (ranges.some((r) => r.end === "present")) return `${first} — present`;
  const last = Math.max(...ranges.map((r) => Number((r.end as string).slice(0, 4))));
  return first === last ? String(first) : `${first} — ${last}`;
}

/** Up to three names joined by " · ", then "+N more". */
export function captionList(names: readonly string[], max = 3): string {
  const shown = names.slice(0, max).join(" · ");
  return names.length > max ? `${shown} +${names.length - max} more` : shown;
}

/** "https://www.ethara.ai/careers" → "ethara.ai" */
export function defaultDomain(href: string): string {
  try {
    return new URL(href).hostname.replace(/^www\./, "");
  } catch {
    return prettyUrl(href);
  }
}

/** "+91 97299 16844" → "tel:+919729916844" (the number is shown with its country code) */
export function phoneHref(phone: string): string {
  return `tel:+${phone.replace(/\D/g, "")}`;
}

/** "67.4%" → 67.4; anything that is not a percentage from 0 to 100 ("8.2 CGPA") has no meter. */
export function scorePercent(score: string | undefined): number | undefined {
  const m = /^(\d{1,3}(?:\.\d+)?)\s?%$/.exec(score?.trim() ?? "");
  const value = m ? Number(m[1]) : NaN;
  return value >= 0 && value <= 100 ? value : undefined;
}

/** The first role that runs to the present, or else the one that ended last (whatever the order on the page). */
export function latestRole(experience: readonly ExperienceEntry[]): Latest {
  const current = experience.find((j) => j.end === "present");
  const job = current ?? experience.reduce<ExperienceEntry | undefined>((a, b) => (a && a.end >= b.end ? a : b), undefined);
  return { label: current ? "Now" : "Latest", current: !!current, role: job?.role ?? "", company: job?.company ?? "", ...(job?.href ? { href: job.href } : {}) };
}

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://kshitijkb28.github.io";

export function deriveView(content: Content): SiteView {
  const { profile } = content;

  const companies: string[] = [];
  for (const j of content.experience) {
    if (!companies.some((c) => c.toLowerCase() === j.company.trim().toLowerCase())) companies.push(j.company.trim());
  }
  const skillCount = new Set(content.skills.flatMap((g) => g.items)).size;
  const years = profile.yearsExperience;

  const annotations: Partial<Record<TitledSectionId, string>> = {
    experience: `${content.experience.length} ${plural(content.experience.length, "role")} · ${yearSpan(content.experience)}`,
    projects: [`${content.projects.length} ${plural(content.projects.length, "product")}`, content.projectsNote].filter(Boolean).join(" · "),
    stack: `${skillCount} ${plural(skillCount, "skill")} · ${content.skills.length} ${plural(content.skills.length, "group")}`,
  };
  const sections = Object.fromEntries(
    TITLED_SECTIONS.map((id, i): [TitledSectionId, SectionMeta] => {
      const meta: SectionMeta = { id, index: pad2(i + 1), label: SECTION_LABELS[id], title: content.titles[id] };
      const annotation = annotations[id];
      return [id, annotation ? { ...meta, annotation } : meta];
    }),
  ) as Record<TitledSectionId, SectionMeta>;

  return {
    site: { url: SITE_URL, name: profile.name, title: content.site.title, description: content.site.description, year: content.site.year, keywords: content.site.keywords },
    profile: { ...profile, ...(profile.phone ? { phoneHref: phoneHref(profile.phone) } : {}), latest: latestRole(content.experience) },
    links: content.links,
    experience: content.experience.map((j, i) => ({ ...j, index: pad2(i + 1), period: formatPeriod(j.start, j.end) })),
    projects: content.projects.map((p, i) => ({
      ...p,
      index: pad2(i + 1),
      ...(p.domain ? { domain: p.domain } : p.href ? { domain: defaultDomain(p.href) } : {}),
    })),
    skills: content.skills,
    education: content.education.map((e) => {
      const percent = scorePercent(e.score);
      return { ...e, period: formatYears(e.start, e.end), ...(percent === undefined ? {} : { scorePercent: percent }) };
    }),
    facts: content.facts,
    stats: [
      { value: years, suffix: years === 1 ? "+ yr" : "+ yrs", label: "Hands-on experience" },
      { value: companies.length, suffix: "", label: plural(companies.length, "Company", "Companies"), caption: captionList(companies) },
      { value: content.projects.length, suffix: "", label: plural(content.projects.length, "Product"), caption: captionList(content.projects.map((p) => p.name)) },
    ],
    sections,
  };
}
