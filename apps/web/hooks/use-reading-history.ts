"use client";

import { useSyncExternalStore } from "react";

import { emptyHistory, readHistory, subscribeHistory, type ReadingHistory } from "@/lib/reading-history";

/** Pinned subjects and recent papers. Empty during prerender and hydration,
    then the browser's copy, so the static HTML and first render agree. */
export function useReadingHistory(): ReadingHistory {
  return useSyncExternalStore(subscribeHistory, readHistory, emptyHistory);
}
