import clsx from "clsx";
import { ArrowUpRight } from "lucide-react";
import type { Latest } from "@/data/view";
import styles from "./about.module.css";

/** NOW cell ("Latest" when no role is current): mono label, 2 px signal rule, the line about the role and its company's link (docs/DESIGN.md §7.2). */
export function NowCell({ latest, line }: { latest: Latest; line: string }) {
  return (
    <div className={clsx("now-cell", styles.now)}>
      <span className="label">{latest.label}</span>
      <p className={styles.nowLine}>{line}</p>
      {latest.href ? (
        <a href={latest.href} className={styles.nowLink} data-cursor target="_blank" rel="noopener noreferrer">
          <span className={styles.nowCompany}>{latest.company}</span>
          <ArrowUpRight className={styles.icon} aria-hidden="true" focusable="false" strokeWidth={1.5} />
          <span className="sr-only"> (opens in new tab)</span>
        </a>
      ) : null}
    </div>
  );
}
