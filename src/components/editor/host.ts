/**
 * What the editor needs from the page it runs on. The three portfolio sites carry the same editor; this file,
 * `preview.tsx`, the first block of `editor.module.css` and `src/lib/editor-site.ts` are what differs between them.
 */
import type { Latest } from "@/data/view";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { bus } from "@/lib/board/bus";
import { applyCalm } from "@/lib/theme";
import { useUI } from "@/store/ui";

/**
 * Once, when edit mode opens: the site's own calm mode, for this visit only (the visitor's setting is left alone). The
 * board rests and every section shows its final state, so nothing flips, slides or splits text that React re-renders.
 */
export function onEditStart(): void {
  useUI.getState().setCalm(true);
  applyCalm(true);
  bus.setCalm(true);
}

/** Shortly after the page's height changed (an edit, the panel opening): the board measures its regions again. */
export function onLayoutChange(): void {
  bus.refresh();
}

/** Wide enough for the side panel beside the page (globals.css makes room for it); below, the form is a bottom sheet. */
export function useSidePanel(): boolean {
  return useMediaQuery("(min-width: 80rem)");
}

/** The lines of the forms that speak of this site (`initial: null`: this site has no letter to hang on a project). */
export const NOTES = {
  name: (name: string) => `The name “${name}” is spelled by the machine and stays as it is.`,
  latest: (...[{ company, href }]: [latest: Latest, line: string]) => (href ? `The link to “${company}” under it comes from Experience by itself.` : `${company || "The latest company"} has no website in Experience, so there is no link under it.`),
  experience: "Newest first. Numbering, dates and the heading’s count update by themselves.",
  projects: (max: number) => `Up to ${max}. Each project prints its own pattern, seeded by its name and tools.`,
  initial: null as string | null,
  stack: "One row per group, top to bottom. A tool that a role or project lists too links to it by itself.",
  city: "For search results.",
  timezone: "Drives the live clock beside your location.",
} as const;
