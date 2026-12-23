import clsx from "clsx";
import type { ReactNode } from "react";
import { DotMeter } from "@/components/ui/DotMeter";
import { Sheet } from "@/components/ui/Sheet";
import { SheetHeader } from "@/components/ui/SheetHeader";
import { Stagger } from "@/components/ui/Stagger";
import { meterFor } from "@/data/derived";
import type { SiteView } from "@/data/view";
import styles from "./education.module.css";
import shared from "./sections.module.css";

/**
 * 05 EDUCATION (docs/DESIGN.md §7.6): table rows with school, degree · field, period, score + 25-disc meter; the rows rise
 * in one after another (Stagger), the meters flip in (DotMeter). The score is optional; only a percentage has a meter.
 */
export function Education({ view, action }: { view: SiteView; action?: ReactNode }) {
  const meta = view.sections.education;
  return (
    <Sheet id="education">
      <div className="container-x">
        <SheetHeader id="education" index={meta.index} title={meta.label} annotation={meta.annotation} action={action} />
        <p className={shared.intro}>{meta.title.join(" ")}</p>
        <table className={styles.table} role="table">
          <caption className="sr-only">Education</caption>
          <thead role="rowgroup">
            <tr className={styles.head} role="row">
              <th scope="col" role="columnheader" className="label">
                School
              </th>
              <th scope="col" role="columnheader" className="label">
                Degree
              </th>
              <th scope="col" role="columnheader" className="label">
                Period
              </th>
              <th scope="col" role="columnheader" className="label">
                Score
              </th>
            </tr>
          </thead>
          <Stagger as="tbody" role="rowgroup">
            {view.education.map((entry) => (
              <tr key={entry.id} className={styles.row} role="row">
                <th scope="row" role="rowheader" className={styles.school}>
                  {entry.school}
                </th>
                <td role="cell" className={clsx(styles.cell, styles.degree)}>
                  {entry.degree}
                  <span aria-hidden="true"> · </span>
                  <span className="sr-only">, </span>
                  {entry.field}
                </td>
                <td role="cell" className={clsx(styles.cell, styles.period)}>
                  {entry.period}
                </td>
                <td role="cell" className={clsx(styles.cell, styles.score)}>
                  {entry.score ? <span className={styles.scoreValue}>{entry.score}</span> : null}
                  {entry.scorePercent === undefined ? null : <DotMeter {...meterFor(entry.scorePercent)} label={`${entry.scorePercent} percent`} className={styles.meter} />}
                </td>
              </tr>
            ))}
          </Stagger>
        </table>
      </div>
    </Sheet>
  );
}
