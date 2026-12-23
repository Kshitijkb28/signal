/**
 * The open section's form: a side panel on wide screens (`useSidePanel`; `html[data-editor-panel="…"]` lets the page make
 * room, and the section keeps its place in the window meanwhile), a bottom-sheet `<dialog>` below (`showModal`: native
 * focus trap, Esc, focus back to the Edit button). Esc closes the side panel too. `data-lenis-prevent` keeps the page's
 * smooth scrolling off the panel: the wheel scrolls the form, not the page behind it.
 */
import { useEffect, useRef, type ReactNode } from "react";
import { useEditor } from "@/store/editor";
import { PANELS } from "./forms";
import { onLayoutChange, useSidePanel } from "./host";
import { takeOpener } from "./preview";
import styles from "./editor.module.css";

function focusFirstField(root: HTMLElement | null) {
  root?.querySelector<HTMLElement>("input, textarea, select, button:not([data-close])")?.focus({ preventScroll: true });
}

/** What the eye rests on: the section's Edit button while it is in the window, else what stands a third of the way down. */
function anchorOf(panel: string) {
  const button = document.querySelector(`[data-edit-panel="${panel}"]`);
  const top = button?.getBoundingClientRect().top ?? -1;
  return top >= 0 && top < window.innerHeight ? button : document.elementFromPoint(window.innerWidth / 4, window.innerHeight / 3);
}

/** Changes the page and scrolls by as much as the change has moved `el`. */
function holding(el: Element | null, change: () => void) {
  const before = el?.getBoundingClientRect().top ?? 0;
  change();
  const moved = el?.isConnected ? el.getBoundingClientRect().top - before : 0;
  if (Math.abs(moved) > 1) window.scrollBy({ top: moved, behavior: "instant" });
}

/**
 * Changes the page with its transitions off, so that it is measured as it will stay. (The "less motion" rules give every
 * property of every element a transition of next to no time: the new type sizes would arrive a frame late.)
 */
function atOnce(change: () => void) {
  const still = document.createElement("style");
  still.textContent = "*, ::before, ::after { transition-property: none !important }";
  document.head.append(still);
  change();
  document.body.getBoundingClientRect(); // lays the page out before they are back
  still.remove();
}

let settling = 0;

/** Tells the page which form stands beside it (null: none), so that it can make room or take it back. */
function standBeside(panel: string | null) {
  const page = document.documentElement;
  const last = page.dataset.editorPanel ?? null;
  const anchor = panel ?? last;
  if (panel === last || !anchor) return;
  const el = anchorOf(anchor);
  holding(el, () =>
    atOnce(() => {
      if (panel) page.dataset.editorPanel = panel;
      else delete page.dataset.editorPanel;
    }),
  );
  window.clearTimeout(settling);
  settling = window.setTimeout(() => holding(el, onLayoutChange), 150);
}

function Sheet({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (!d.open) d.showModal();
    focusFirstField(d);
    return () => {
      if (d.open) d.close();
    };
  }, []);
  return (
    <dialog ref={ref} id="editor-panel" className={styles.sheet} aria-labelledby="editor-panel-title" onClose={onClose} data-lenis-prevent="">
      {children}
    </dialog>
  );
}

export function EditorPanel() {
  const panel = useEditor((s) => s.panel);
  const setPanel = useEditor((s) => s.setPanel);
  const desktop = useSidePanel();
  const asideRef = useRef<HTMLElement>(null);

  const close = () => {
    setPanel(null);
    const back = takeOpener();
    requestAnimationFrame(() => back?.focus({ preventScroll: true }));
  };

  useEffect(() => {
    if (panel && desktop) focusFirstField(asideRef.current);
  }, [panel, desktop]);

  const beside = desktop ? panel : null;
  useEffect(() => standBeside(beside), [beside]);
  useEffect(() => () => standBeside(null), []); // out of edit mode with a form open

  if (!panel) return null;
  const { title, Form } = PANELS[panel];
  const content = (
    <>
      <div className={styles.panelHead}>
        <h2 id="editor-panel-title" className={styles.panelTitle}>
          {title}
        </h2>
        <button type="button" className={`${styles.button} ${styles.icon}`} data-close="" aria-label={`Close ${title}`} onClick={close}>
          ✕
        </button>
      </div>
      <div className={styles.panelBody}>
        <Form />
      </div>
    </>
  );

  if (!desktop) return <Sheet onClose={close}>{content}</Sheet>;
  return (
    <aside
      ref={asideRef}
      id="editor-panel"
      className={styles.panel}
      role="dialog"
      aria-modal="false"
      aria-labelledby="editor-panel-title"
      data-lenis-prevent=""
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          close();
        }
      }}
    >
      {content}
    </aside>
  );
}
