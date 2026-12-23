import type { ReactNode } from "react";
import { Sheet } from "@/components/ui/Sheet";
import { SheetHeader } from "@/components/ui/SheetHeader";
import { seenIn } from "@/data/derived";
import type { SiteView } from "@/data/view";
import { DepartureBoard } from "./stack/DepartureBoard";
import shared from "./sections.module.css";

/** 04 STACK (docs/DESIGN.md §7.5): the departure board of split-flap rows with SEEN IN cross-references. */
export function Stack({ view, action }: { view: SiteView; action?: ReactNode }) {
  const meta = view.sections.stack;
  return (
    <Sheet id="stack">
      <div className="container-x">
        <SheetHeader id="stack" index={meta.index} title={meta.label} annotation={meta.annotation} action={action} />
        <p className={shared.intro}>{meta.title.join(" ")}</p>
        <DepartureBoard groups={view.skills} seen={seenIn(view)} />
      </div>
    </Sheet>
  );
}
