"use client";

import { useLocalTime } from "@/hooks/useLocalTime";
import styles from "./contact.module.css";

/** Live local time in the résumé's timezone ("02:36 pm"), updated per minute. Empty on the server and during hydration. */
export function LocalTime({ timeZone }: { timeZone: string }) {
  return <span className={styles.time}>{useLocalTime(timeZone)}</span>;
}
