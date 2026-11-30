import { StrictMode, startTransition } from "react";
import { hydrateRoot } from "react-dom/client";
import { StartClient } from "@tanstack/react-start/client";
import { Buffer } from "buffer";
import {
  isChunkLoadError,
  reloadForStaleDeploy,
  stripStaleDeployBustParam,
} from "@/lib/stale-deploy";

/** After a deploy, stale tabs can request hashed chunks that 404. Hard-reload with HTML bust. */
if (typeof window !== "undefined") {
  const g = globalThis as typeof globalThis & {
    Buffer?: typeof Buffer;
    process?: { env?: Record<string, string | undefined>; nextTick?: (...args: unknown[]) => void };
  };
  g.Buffer = g.Buffer ?? Buffer;
  if (!g.process) g.process = { env: {} };
  if (typeof g.process.nextTick !== "function") {
    g.process.nextTick = (fn: unknown, ...args: unknown[]) => {
      queueMicrotask(() => {
        if (typeof fn === "function") (fn as (...a: unknown[]) => void)(...args);
      });
    };
  }

  stripStaleDeployBustParam();

  window.addEventListener("vite:preloadError", (event) => {
    event.preventDefault();
    reloadForStaleDeploy();
  });

  window.addEventListener("unhandledrejection", (event) => {
    if (!isChunkLoadError(event.reason)) return;
    event.preventDefault();
    reloadForStaleDeploy();
  });

  // Benign browser noise that SEO auditors often flag as "JavaScript errors".
  window.addEventListener("error", (event) => {
    const msg = String(event.message || "");
    if (
      /ResizeObserver loop|Loading CSS chunk|ChunkLoadError|dynamically imported module/i.test(msg) ||
      isChunkLoadError(event.error)
    ) {
      event.preventDefault();
      if (isChunkLoadError(event.error)) reloadForStaleDeploy();
    }
  });
}

startTransition(() => {
  hydrateRoot(
    document,
    <StrictMode>
      <StartClient />
    </StrictMode>,
  );
});
