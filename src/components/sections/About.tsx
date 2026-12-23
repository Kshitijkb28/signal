import clsx from "clsx";
import type { ReactNode } from "react";
import { Reveal } from "@/components/ui/Reveal";
import { Sheet } from "@/components/ui/Sheet";
import { SheetHeader } from "@/components/ui/SheetHeader";
import type { SiteView } from "@/data/view";
import { FactsTable } from "./about/FactsTable";
import { NowCell } from "./about/NowCell";
import { StatsRow } from "./about/StatsRow";
import styles from "./about/about.module.css";
import shared from "./sections.module.css";

/** 01 ABOUT (docs/DESIGN.md §7.2): intro + NOW cell left, paragraphs / facts / stats right at lg; one column on phones. */
export function About({ view, action }: { view: SiteView; action?: ReactNode }) {
  const { profile, facts, stats, sections } = view;
  const meta = sections.about;
  return (
    <Sheet id="about">
      <div className={clsx("container-x", styles.grid)}>
        <SheetHeader id="about" index={meta.index} title={meta.label} annotation={meta.annotation} action={action} className={styles.header} />
        <div className={styles.lead}>
          <p className={shared.intro}>{meta.title.join(" ")}</p>
          <NowCell latest={profile.latest} line={profile.latestLine} />
        </div>
        <div className={styles.body}>
          {profile.summary.map((paragraph, i) => (
            <Reveal key={i} as="p" lines delay={i === 0 ? 0 : 120} className={i === 0 ? styles.summary : styles.summary2}>
              {paragraph}
            </Reveal>
          ))}
          <FactsTable facts={facts} />
          <StatsRow stats={stats} />
        </div>
      </div>
    </Sheet>
  );
}
