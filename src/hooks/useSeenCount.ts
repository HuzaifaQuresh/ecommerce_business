import { useEffect, useRef, useState } from "react";

function readSeen(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeSeen(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* storage can be blocked */
  }
}

function latest(stamps: string[]): string {
  return stamps.reduce((max, stamp) => (stamp > max ? stamp : max), "");
}

/**
 * Count of timestamps newer than the last time this section was open.
 * Opening the section clears the count without changing the underlying rows.
 */
export function useSeenCount(active: boolean, storageKey: string, timestamps: string[]) {
  const [seenAt, setSeenAt] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const visitMarked = useRef(false);

  useEffect(() => {
    setSeenAt(readSeen(storageKey));
    setHydrated(true);
  }, [storageKey]);

  useEffect(() => {
    if (!active) {
      visitMarked.current = false;
      return;
    }
    if (!hydrated) return;

    const newestItem = latest(timestamps);
    const mark = visitMarked.current
      ? newestItem
      : latest([seenAt ?? "", newestItem, new Date().toISOString()]);
    visitMarked.current = true;
    if (!mark || (seenAt && mark <= seenAt)) return;
    setSeenAt(mark);
    writeSeen(storageKey, mark);
  }, [active, hydrated, storageKey, seenAt, timestamps]);

  if (!hydrated || active) return 0;
  if (!seenAt) return timestamps.length;
  return timestamps.filter((stamp) => stamp > seenAt).length;
}
