import { Stagger } from "@/components/ui/Stagger";
import type { Fact } from "@/data/contract";
import styles from "./about.module.css";

/**
 * Facts as a real table (label over value per cell): one column below 360 px, two from 360 px. The display changes are
 * paired with explicit ARIA roles so every browser keeps exposing it as a table. The rows enter 40 ms apart (Stagger).
 */
export function FactsTable({ facts }: { facts: readonly Fact[] }) {
  return (
    <table className={styles.facts} role="table">
      <caption className="sr-only">Facts</caption>
      <Stagger as="tbody" role="rowgroup">
        {facts.map((fact, i) => (
          <tr key={i} role="row">
            <th scope="row" role="rowheader" className="label">
              {fact.label}
            </th>
            <td role="cell">{fact.value}</td>
          </tr>
        ))}
      </Stagger>
    </table>
  );
}
