import { useEffect, useState } from "react";
import { useRouterState } from "@tanstack/react-router";

/**
 * Thin top bar while a page is loading after a click, so the visitor sees the click worked.
 * Appears only if loading takes longer than ~120 ms (instant pages show nothing).
 */
export function NavigationProgress() {
  const pending = useRouterState({ select: (s) => s.status === "pending" });
  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (pending) {
      const show = window.setTimeout(() => {
        setVisible(true);
        setProgress(15);
      }, 120);
      // Creep towards 90% while waiting; the jump to 100% happens when loading finishes.
      const creep = window.setInterval(() => {
        setProgress((p) => (p < 90 ? p + (90 - p) * 0.12 : p));
      }, 200);
      return () => {
        window.clearTimeout(show);
        window.clearInterval(creep);
      };
    }
    setProgress((p) => (p > 0 ? 100 : 0));
    const hide = window.setTimeout(() => {
      setVisible(false);
      setProgress(0);
    }, 250);
    return () => window.clearTimeout(hide);
  }, [pending]);

  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-[3px]"
      style={{ opacity: visible ? 1 : 0, transition: "opacity 200ms ease" }}
    >
      <div
        className="h-full bg-[#0052B4] shadow-[0_0_8px_rgba(0,82,180,0.6)]"
        style={{ width: `${progress}%`, transition: "width 200ms ease-out" }}
      />
    </div>
  );
}
