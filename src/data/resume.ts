/**
 * Portfolio content for the layout, the navigation, the board and the generated routes. Every fact lives in
 * `src/data/content.json` (`@content`), the single source of truth that the in-page editor changes; this module is a
 * typed view of it through `deriveView`. The sections get theirs from `src/app/page.tsx`, which is also where an invalid
 * file fails the build (`parseContent`), so a bad edit never deploys.
 */
import content from "@content";
import { deriveView } from "./view";

export { content };

export const view = deriveView(content);

export const SITE = view.site;
export const profile = view.profile;
export const links = view.links;
export const sectionMeta = view.sections;
export const allSkills: string[] = Array.from(new Set(view.skills.flatMap((g) => g.items)));
