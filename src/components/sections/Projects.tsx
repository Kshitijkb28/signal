import clsx from "clsx";
import type { ReactNode } from "react";
import { Sheet } from "@/components/ui/Sheet";
import { SheetHeader } from "@/components/ui/SheetHeader";
import { caConfigs } from "@/data/derived";
import type { SiteView } from "@/data/view";
import { PrintProgress } from "./projects/PrintProgress";
import { Printout } from "./projects/Printout";
import styles from "./projects/projects.module.css";
import shared from "./sections.module.css";

/**
 * 03 PROJECTS (docs/DESIGN.md §7.4): vertical printouts with sticky automaton windows. The sheet is clear so the
 * board shows through the windows; the header block and each text panel carry the paper themselves (`.panel`).
 */
export function Projects({ view, action }: { view: SiteView; action?: ReactNode }) {
  const { projects } = view;
  const meta = view.sections.projects;
  const automata = caConfigs(projects);
  return (
    <Sheet id="projects" className="sheet--clear">
      <div className="container-x">
        <div className={clsx("panel", styles.lead)}>
          <SheetHeader id="projects" index={meta.index} title={meta.label} annotation={meta.annotation} action={action} />
          <p className={shared.intro}>{meta.title.join(" ")}</p>
        </div>
        <div className={styles.printouts}>
          {projects.map((project, i) => (
            <Printout key={project.id} project={project} ca={automata[i]} />
          ))}
        </div>
      </div>
      <PrintProgress ids={projects.map((p) => p.id)} />
    </Sheet>
  );
}
