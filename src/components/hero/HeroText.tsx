import clsx from "clsx";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { heroCtas } from "@/data/derived";
import type { ViewProfile } from "@/data/view";
import { heroCtaId } from "./ctas";
import { HeroCue } from "./HeroCue";
import { HeroHeading } from "./HeroHeading";
import { HeroRegion } from "./HeroRegion";
import styles from "./hero.module.css";

/**
 * The hero's words (docs/DESIGN.md §7.1), apart from the shell and the machine behind them so that the in-page editor can
 * re-render them alone. Every text block is a board region: `hero-h1` (+ `excl-h1` in echo mode), `excl-eyebrow`,
 * `excl-hook`, `excl-cta`, and the `hero-echo` band. `action` is the editor's button.
 */
export function HeroText({ profile, action }: { profile: ViewProfile; action?: ReactNode }) {
  return (
    <div className={clsx("container-x", styles.inner)}>
      <div className={styles.top}>
        <HeroRegion as="p" id="excl-eyebrow" kind="exclusion" className={clsx("label", styles.sub, styles.eyebrow)}>
          <span className={styles.clip}>
            <span className={styles.line}>{profile.eyebrow}</span>
          </span>
        </HeroRegion>
        <HeroHeading className={styles.h1}>
          <span className={styles.name}>{profile.firstName}</span>
          <span className={styles.name}>{profile.lastName}</span>
        </HeroHeading>
        <HeroRegion id="hero-echo" kind="echo" className={clsx("echo-band", styles.echo)} aria-hidden />
        {action}
      </div>
      <div className={styles.bottom}>
        <HeroRegion as="p" id="excl-hook" kind="exclusion" className={clsx(styles.sub, styles.hook)}>
          <span className={styles.clip}>
            <span className={styles.line}>{profile.hook}</span>
          </span>
        </HeroRegion>
        <HeroRegion id="excl-cta" kind="exclusion" className={clsx(styles.sub, styles.ctas)}>
          <div className={styles.clip}>
            <div className={clsx(styles.line, styles.ctaGrid)}>
              {heroCtas(profile).map((cta) => (
                <Button
                  key={cta.key}
                  id={heroCtaId(cta.key)}
                  href={cta.href}
                  variant={cta.variant}
                  external={cta.external}
                  className={cta.variant === "text" ? styles.resume : undefined}
                >
                  {cta.label}
                </Button>
              ))}
            </div>
          </div>
        </HeroRegion>
        <HeroCue />
      </div>
    </div>
  );
}
