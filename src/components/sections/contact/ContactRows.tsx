import clsx from "clsx";
import { LinkRow } from "@/components/ui/LinkRow";
import { Stagger } from "@/components/ui/Stagger";
import type { SiteView, ViewProfile } from "@/data/view";
import { prettyUrl } from "@/lib/text";
import { LocalTime } from "./LocalTime";
import styles from "./contact.module.css";

/** Host-less display form of a profile URL, e.g. "in/kshitij-bhardwaj-067240232" (the whole link while it is only half typed). */
function handle(href: string): string {
  try {
    return new URL(href).pathname.replace(/^\/+|\/+$/g, "") || prettyUrl(href);
  } catch {
    return prettyUrl(href);
  }
}

/** The ruled contact list: email, phone (when there is one), LinkedIn, GitHub and the location with its live local time; the rows enter 40 ms apart (Stagger). */
export function ContactRows({ profile, links }: { profile: ViewProfile; links: SiteView["links"] }) {
  return (
    <Stagger as="ul" className={clsx("link-rows", styles.rows)} role="list">
      <li>
        <LinkRow href={`mailto:${profile.email}`} label="Email" value={profile.email} />
      </li>
      {profile.phoneHref ? (
        <li>
          <LinkRow href={profile.phoneHref} label="Phone" value={profile.phone} />
        </li>
      ) : null}
      <li>
        <LinkRow href={links.linkedin.href} label={links.linkedin.label} value={handle(links.linkedin.href)} external />
      </li>
      <li>
        <LinkRow href={links.github.href} label={links.github.label} value={handle(links.github.href)} external />
      </li>
      <li className={styles.staticRow}>
        <span className="label">Location</span>
        <span className={styles.staticValue}>
          {profile.location} · {profile.timezone} · <LocalTime timeZone={profile.timezone} />
        </span>
      </li>
    </Stagger>
  );
}
