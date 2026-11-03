import { useEffect, useState } from "react";

function storageKeyFor(key: string): string {
  return `sz-inbox-draft:${key}`;
}

/** Keeps a reply draft across tab switches and route remounts. */
export function usePersistedDraft(key: string) {
  const storageKey = storageKeyFor(key);
  const [value, setValue] = useState("");

  useEffect(() => {
    try {
      setValue(sessionStorage.getItem(storageKey) ?? "");
    } catch {
      setValue("");
    }
  }, [storageKey]);

  const update = (next: string) => {
    setValue(next);
    try {
      if (next) sessionStorage.setItem(storageKey, next);
      else sessionStorage.removeItem(storageKey);
    } catch {
      /* sessionStorage can be blocked */
    }
  };

  const clear = () => update("");

  return { value, update, clear };
}
