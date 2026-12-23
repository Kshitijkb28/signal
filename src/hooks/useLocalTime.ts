"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * Live wall-clock time in the résumé's timezone, formatted by Intl (en-IN, 2-digit hour and minute → "09:41 pm"),
 * per docs/DESIGN.md §7.7. A zone Intl does not know (one half typed in the in-page editor) shows no time. The server and hydration snapshots are "" so markup never disagrees; the first client
 * render fills it in. One module-level timer fires at the next minute boundary for every subscriber, and a
 * visibility listener re-syncs the clock after background-tab throttling.
 */

type Listener = () => void;

const MINUTE = 60_000;
const listeners = new Set<Listener>();
let timer = 0;
const formatters = new Map<string, Intl.DateTimeFormat | null>();
let cached = { zone: "", minute: -1, text: "" };

function getFormatter(timeZone: string): Intl.DateTimeFormat | null {
  let formatter = formatters.get(timeZone);
  if (formatter === undefined) {
    try {
      formatter = new Intl.DateTimeFormat("en-IN", { timeZone, hour: "2-digit", minute: "2-digit" });
    } catch {
      formatter = null;
    }
    formatters.set(timeZone, formatter);
  }
  return formatter;
}

/** "09:41 pm" for a Date in `timeZone`, or "" where Intl does not know the zone. */
export function formatLocalTime(date: Date, timeZone: string): string {
  return getFormatter(timeZone)?.format(date) ?? "";
}

function notify(): void {
  for (const fn of listeners) fn();
}

function arm(): void {
  window.clearTimeout(timer);
  // 20 ms past the boundary so Date.now() has certainly rolled into the new minute
  timer = window.setTimeout(() => {
    notify();
    if (listeners.size > 0) arm();
  }, MINUTE - (Date.now() % MINUTE) + 20);
}

function onVisibilityChange(): void {
  if (document.visibilityState === "visible") {
    notify();
    arm();
  }
}

function subscribe(fn: Listener): () => void {
  if (listeners.size === 0) {
    arm();
    document.addEventListener("visibilitychange", onVisibilityChange);
  }
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
    if (listeners.size === 0) {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    }
  };
}

/** Cached per zone and minute so React sees a stable snapshot between ticks. */
function readTime(zone: string): string {
  const now = Date.now();
  const minute = Math.floor(now / MINUTE);
  if (minute !== cached.minute || zone !== cached.zone) cached = { zone, minute, text: formatLocalTime(new Date(now), zone) };
  return cached.text;
}

const getServerSnapshot = (): string => "";

/** The time in `timeZone` as "hh:mm am|pm"; "" on the server and until hydration completes, then updated every minute. */
export function useLocalTime(timeZone: string): string {
  return useSyncExternalStore(
    subscribe,
    useCallback(() => readTime(timeZone), [timeZone]),
    getServerSnapshot,
  );
}
