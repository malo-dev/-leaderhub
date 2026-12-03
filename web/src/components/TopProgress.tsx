"use client";

import { useAppSelector } from "@/store/store";

/**
 * A thin bar at the very top of the window, visible while any request is
 * running. It reads the RTK Query state, so no page has to drive it.
 */
export function TopProgress() {
  const busy = useAppSelector(
    (state) =>
      Object.values(state.api.queries).some((query) => query?.status === "pending") ||
      Object.values(state.api.mutations).some((mutation) => mutation?.status === "pending"),
  );

  return (
    <div
      role="progressbar"
      aria-label="Chargement"
      aria-hidden={!busy}
      className={`fixed top-0 inset-x-0 h-0.5 z-50 overflow-hidden pointer-events-none transition-opacity duration-surface-exit ${busy ? "opacity-100" : "opacity-0"}`}
    >
      <div className="h-full w-1/3 bg-light-primary animate-progress-slide" />
    </div>
  );
}
