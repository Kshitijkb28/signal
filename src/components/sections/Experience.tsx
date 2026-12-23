import { Fragment, type ReactNode } from "react";
import { Sheet } from "@/components/ui/Sheet";
import { SheetHeader } from "@/components/ui/SheetHeader";
import type { SiteView } from "@/data/view";
import { Entry } from "./experience/Entry";
import { TapeRule, TapeStrip } from "./experience/Tape";
import styles from "./experience/experience.module.css";
import shared from "./sections.module.css";

/** 02 EXPERIENCE (docs/DESIGN.md §7.3): a ledger on a sheet inset 56 px at lg so the board's tape shows beside it. */
export function Experience({ view, action }: { view: SiteView; action?: ReactNode }) {
  const meta = view.sections.experience;
  const years = view.experience.map((entry) => entry.start.slice(0, 4)).sort();
  return (
    <Sheet id="experience" strip>
      <TapeStrip first={years[0]} last={years[years.length - 1]} />
      <div className="container-x">
        <SheetHeader id="experience" index={meta.index} title={meta.label} annotation={meta.annotation} action={action} />
        <p className={shared.intro}>{meta.title.join(" ")}</p>
        <div className={styles.entries}>
          {view.experience.map((entry, i) => (
            <Fragment key={entry.id}>
              {i > 0 ? <TapeRule /> : null}
              <Entry entry={entry} />
            </Fragment>
          ))}
        </div>
      </div>
    </Sheet>
  );
}
