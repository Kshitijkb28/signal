import { StaticField } from "@/components/board/StaticField";
import { EditSlot } from "@/components/editor/EditSlot";
import type { ViewProfile } from "@/data/view";
import { HeroShell } from "./HeroShell";
import { HeroText } from "./HeroText";
import styles from "./hero.module.css";

/**
 * "The Board" (docs/DESIGN.md §7.1, §5). Server-rendered: the h1 is the LCP element and never waits for JS.
 * Sub-copy (`.sub`) sits inside clipped line wrappers that are held only for JS users with motion on and slide in
 * once HeroShell sets `data-reveal` on the section (min(T + 1650, 1800 ms)); a 3 s CSS safety timer reveals them
 * regardless. Only the words sit in the editor's slot, so the shell and the field stay while they change.
 */
export function Hero({ profile }: { profile: ViewProfile }) {
  return (
    <HeroShell>
      <StaticField className={styles.field} />
      <EditSlot id="hero">
        <HeroText profile={profile} />
      </EditSlot>
    </HeroShell>
  );
}
