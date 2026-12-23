import type { ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { SheetHeader } from "@/components/ui/SheetHeader";
import type { SiteView } from "@/data/view";
import { withBase } from "@/lib/base";
import { ContactRows } from "./contact/ContactRows";
import { EmailFlap } from "./contact/EmailFlap";
import styles from "./contact/contact.module.css";
import shared from "./sections.module.css";

/** 06 CONTACT (docs/DESIGN.md §7.7): the email flap button, the ruled rows and the primary résumé button. */
export function Contact({ view, action }: { view: SiteView; action?: ReactNode }) {
  const { profile, links } = view;
  const meta = view.sections.contact;
  return (
    <Sheet id="contact">
      <div className="container-x">
        <SheetHeader id="contact" index={meta.index} title={meta.label} annotation={meta.annotation} action={action} />
        <p className={shared.intro}>{meta.title.join(" ")}</p>
        <div className={styles.grid}>
          <div className={styles.email}>
            <EmailFlap email={profile.email} />
          </div>
          <div className={styles.aside}>
            <ContactRows profile={profile} links={links} />
            <Button href={withBase(profile.resumePdf)} variant="primary" external className={styles.resume}>
              Résumé (PDF)
            </Button>
          </div>
        </div>
      </div>
    </Sheet>
  );
}
