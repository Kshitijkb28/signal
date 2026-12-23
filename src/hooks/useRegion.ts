"use client";

import { useEffect, useRef, type RefObject } from "react";
import { bus } from "@/lib/board/bus";
import type { CASpec } from "@/lib/board/ca";
import type { RegionKind } from "@/lib/board/types";

/** Registers the element as a board region for its mounted lifetime. */
export function useRegion<T extends HTMLElement>(id: string, kind: RegionKind, word?: string, ca?: CASpec): RefObject<T | null> {
  const ref = useRef<T>(null);
  const rule = ca?.rule;
  const seed = ca?.seed;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    return bus.register(el, { id, kind, word, ca: rule === undefined || seed === undefined ? undefined : { rule, seed } });
  }, [id, kind, word, rule, seed]);
  return ref;
}
