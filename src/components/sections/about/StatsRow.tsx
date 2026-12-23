import { Odometer } from "@/components/ui/Odometer";
import type { Stat } from "@/data/view";
import styles from "./about.module.css";

/** Three ruled cells: odometer numeral + suffix, label, caption (docs/DESIGN.md §7.2). */
export function StatsRow({ stats }: { stats: readonly Stat[] }) {
  return (
    <ul className={styles.stats} role="list">
      {stats.map((stat, i) => (
        <li key={i} className={styles.stat}>
          <span className={styles.value}>
            <Odometer value={stat.value} digits={1} />
            {stat.suffix ? <span className={styles.suffix}>{stat.suffix.trim()}</span> : null}
          </span>
          <span className={styles.statLabel}>{stat.label}</span>
          {stat.caption ? <span className={styles.caption}>{stat.caption}</span> : null}
        </li>
      ))}
    </ul>
  );
}
