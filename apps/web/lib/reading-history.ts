/* =====================================================================
   Pinned subjects and recently opened papers, kept in this browser only.
   No account needed, nothing sent anywhere. The Continue card is the
   newest entry of `recent`.
   ===================================================================== */

export type RecentPaper = {
  paperKey: string;
  /** The question last on screen. */
  question: number;
  at: number;
};

export type ReadingHistory = { pinned: string[]; recent: RecentPaper[] };

const KEY = "sw:reading-history";
const MAX_RECENT = 8;
const EMPTY: ReadingHistory = { pinned: [], recent: [] };

const listeners = new Set<() => void>();
let cached: { raw: string | null; value: ReadingHistory } | null = null;

export function readHistory(): ReadingHistory {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(KEY);
  } catch {
    return EMPTY; // storage blocked (private mode, settings)
  }
  // useSyncExternalStore needs the same object back while nothing changed.
  if (cached && cached.raw === raw) return cached.value;
  let value = EMPTY;
  try {
    const parsed = raw ? (JSON.parse(raw) as Partial<ReadingHistory>) : null;
    if (parsed) {
      value = {
        pinned: Array.isArray(parsed.pinned) ? parsed.pinned.filter((c) => typeof c === "string") : [],
        recent: Array.isArray(parsed.recent) ? parsed.recent.filter((r) => r && typeof r.paperKey === "string") : [],
      };
    }
  } catch {
    value = EMPTY;
  }
  cached = { raw, value };
  return value;
}

export function emptyHistory(): ReadingHistory {
  return EMPTY;
}

function write(next: ReadingHistory) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Full or blocked: the page still works, it just forgets.
  }
  listeners.forEach((notify) => notify());
}

export function subscribeHistory(notify: () => void) {
  listeners.add(notify);
  // Another tab changed it.
  const onStorage = (e: StorageEvent) => e.key === KEY && notify();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(notify);
    window.removeEventListener("storage", onStorage);
  };
}

export function togglePinned(code: string) {
  const h = readHistory();
  const pinned = h.pinned.includes(code) ? h.pinned.filter((c) => c !== code) : [...h.pinned, code];
  write({ ...h, pinned });
}

export function rememberPaper(paperKey: string, question: number) {
  const h = readHistory();
  const top = h.recent[0];
  if (top && top.paperKey === paperKey && top.question === question) return;
  const recent = [{ paperKey, question, at: Date.now() }, ...h.recent.filter((r) => r.paperKey !== paperKey)];
  write({ ...h, recent: recent.slice(0, MAX_RECENT) });
}

export function forgetRecent() {
  write({ ...readHistory(), recent: [] });
}
