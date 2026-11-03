/** Detect Vite / bundler chunk misses after a deploy (stale HTML → deleted hashed assets). */
export function isChunkLoadError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error ?? "");
  return /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Loading chunk [\d]+ failed|Unable to preload CSS|error loading CSS chunk|ChunkLoadError/i.test(
    msg,
  );
}

const RELOAD_AT_KEY = "sz:chunk-reload-at";
const RELOAD_COUNT_KEY = "sz:chunk-reload-count";

/**
 * Hard-reload once (or twice) to pick up fresh HTML after a deploy.
 * Returns false if we already retried recently (avoid infinite loop).
 */
export function reloadForStaleDeploy(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const now = Date.now();
    const last = Number(sessionStorage.getItem(RELOAD_AT_KEY) || "0");
    let count = Number(sessionStorage.getItem(RELOAD_COUNT_KEY) || "0");
    if (now - last > 20_000) count = 0;
    if (count >= 2) return false;
    sessionStorage.setItem(RELOAD_AT_KEY, String(now));
    sessionStorage.setItem(RELOAD_COUNT_KEY, String(count + 1));
  } catch {
    /* still reload once */
  }
  // Bust any intermediary HTML cache without leaving a permanent query param.
  const url = new URL(window.location.href);
  url.searchParams.set("_sz", String(Date.now()));
  window.location.replace(url.toString());
  return true;
}

/** Strip one-shot deploy cache-bust param so URLs stay clean after reload. */
export function stripStaleDeployBustParam(): void {
  if (typeof window === "undefined") return;
  try {
    const url = new URL(window.location.href);
    if (!url.searchParams.has("_sz")) return;
    url.searchParams.delete("_sz");
    const next = `${url.pathname}${url.search}${url.hash}`;
    window.history.replaceState(window.history.state, "", next);
  } catch {
    /* ignore */
  }
}
