/**
 * Fixed at the top while editing (it replaces the top bar): what changed, what blocks a publish, and the controls. Below
 * 64rem the controls stand at the bottom of the screen, which leaves a phone's whole width to the status.
 */
import { useState } from "react";
import type { EditMode } from "@/store/editor";
import { useEditor } from "@/store/editor";
import type { PublishStatus } from "./follow";
import { rememberOpener } from "./preview";
import styles from "./editor.module.css";

export interface EditBarProps {
  mode: EditMode;
  changes: number;
  issues: number;
  /** a status from the publish flow ("Building…", "Live ✓"), shown instead of the counts until the next edit */
  status?: PublishStatus | null;
  canPublish: boolean;
  onPublish?: () => void;
  onExit: () => void;
  onSignOut?: () => void;
}

/** The controls' signs, drawn on a 24 × 24 grid (as characters, some phones show an emoji or an empty box). */
const SIGNS = {
  site: "M4 8h9M17 8h3M15 5v6M4 16h3M11 16h9M9 13v6",
  discard: "M9 14 4 9l5-5M4 9h10a5.5 5.5 0 0 1 0 11h-3",
  publish: "M12 20V5M6 11l6-6 6 6",
  signOut: "M10 4H5v16h5M10 12h10M16 8l4 4-4 4",
  exit: "M6 6l12 12M18 6 6 18",
} as const;

function Sign({ of }: { of: keyof typeof SIGNS }) {
  return (
    <svg className={styles.sign} viewBox="0 0 24 24" aria-hidden="true">
      <path d={SIGNS[of]} />
    </svg>
  );
}

export function EditBar({ mode, changes, issues, status, canPublish, onPublish, onExit, onSignOut }: EditBarProps) {
  const discard = useEditor((s) => s.discard);
  const setPanel = useEditor((s) => s.setPanel);
  const [confirming, setConfirming] = useState(false);
  const counts = `${changes} change${changes === 1 ? "" : "s"}${issues ? ` · ${issues} to fix` : ""}`;
  const line = status?.text ?? (mode === "demo" ? `Demo · ${counts} · nothing is published` : counts);

  return (
    <div className={styles.bar} role="region" aria-label="Editor">
      <div className={styles.status}>
        <span className={styles.statusTitle}>Editing</span>
        <span className={styles.statusLine} role="status" data-tone={status?.tone ?? (issues ? "error" : undefined)}>
          {line}
        </span>
      </div>
      {status?.action?.kind === "reload" ? (
        <button type="button" className={styles.button} onClick={() => window.location.reload()}>
          {status.action.label}
        </button>
      ) : status?.action?.kind === "link" ? (
        <a className={styles.button} href={status.action.href} target="_blank" rel="noopener noreferrer">
          {status.action.label}
        </a>
      ) : null}
      {confirming ? (
        <div className={styles.actions}>
          <button
            type="button"
            className={`${styles.button} ${styles.danger}`}
            onClick={() => {
              discard();
              setConfirming(false);
            }}
          >
            Discard {changes}
          </button>
          <button type="button" className={styles.button} onClick={() => setConfirming(false)}>
            Keep
          </button>
        </div>
      ) : (
        <div className={styles.actions}>
          <button
            type="button"
            className={styles.button}
            aria-label="Site settings"
            onClick={(e) => {
              rememberOpener(e.currentTarget);
              setPanel("site");
            }}
          >
            <Sign of="site" />
            Site
          </button>
          <button type="button" className={styles.button} aria-label="Discard changes" disabled={changes === 0} onClick={() => setConfirming(true)}>
            <Sign of="discard" />
            Discard
          </button>
          <button
            type="button"
            className={`${styles.button} ${styles.primary}`}
            aria-label="Publish"
            disabled={!canPublish}
            title={mode === "demo" ? "Demo mode: publishing is off" : issues ? "Fix the marked fields first" : undefined}
            onClick={onPublish}
          >
            <Sign of="publish" />
            Publish
          </button>
          {onSignOut ? (
            <button type="button" className={`${styles.button} ${styles.quiet}`} aria-label="Sign out of editing on this device" onClick={onSignOut}>
              <Sign of="signOut" />
              Sign out
            </button>
          ) : null}
          <button type="button" className={`${styles.button} ${styles.quiet}`} aria-label="Exit edit mode" onClick={onExit}>
            <Sign of="exit" />
            Exit
          </button>
        </div>
      )}
    </div>
  );
}
