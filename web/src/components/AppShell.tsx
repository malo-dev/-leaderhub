"use client";

// APP SHELL — everything around the pages once logged in: the coloured halos,
// the sidebar, and the guard that sends visitors without a session to /connexion.

import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useLogout } from "@/lib/useLogout";
import { useGetMeQuery } from "@/store/api";
import { useAppSelector } from "@/store/store";
import { Sidebar } from "./Sidebar";
import { LoadError, Skeleton } from "./ui";
import { errorMessage } from "@/lib/format";

export function Halos() {
  return (
    <div aria-hidden="true" className="fixed inset-0 pointer-events-none overflow-hidden z-0">
      <div className="absolute -top-24 left-1/4 w-96 h-96 rounded-full bg-mesh-teal/75 blur-3xl" />
      <div className="absolute bottom-0 right-1/4 w-[28rem] h-[28rem] rounded-full bg-mesh-rose/70 blur-3xl" />
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const me = useGetMeQuery();
  const expired = useAppSelector((state) => state.ui.sessionExpired);
  const { logout, loggingOut } = useLogout();

  const unauthorized = (me.error as { status?: unknown } | undefined)?.status === 401;
  const mustLogin = unauthorized || expired;

  useEffect(() => {
    if (mustLogin) router.replace("/connexion");
  }, [mustLogin, router]);

  return (
    <>
      <Halos />
      <div className="relative z-10 min-h-screen flex flex-col lg:flex-row">
        {me.data && !mustLogin ? (
          <>
            <Sidebar user={me.data} onLogout={logout} loggingOut={loggingOut} />
            <div className="flex-1 flex flex-col min-w-0">{children}</div>
          </>
        ) : me.error && !mustLogin ? (
          <div className="flex-1 p-section">
            <LoadError message={errorMessage(me.error)} onRetry={me.refetch} />
          </div>
        ) : (
          <ShellSkeleton />
        )}
      </div>
    </>
  );
}

/** The outline of the screen while we check the session. */
function ShellSkeleton() {
  return (
    <>
      <aside
        aria-busy="true"
        aria-label="Chargement"
        className="w-full lg:w-64 lg:min-h-screen bg-light-surface-container-lowest/65 backdrop-blur-xl border-b lg:border-b-0 lg:border-r border-light-surface-container-lowest/80 flex flex-col gap-gutter-md px-gutter-md py-gutter-lg shrink-0"
      >
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-9 w-full" />
      </aside>
      <div className="flex-1 flex flex-col min-w-0">
        <div className="px-gutter-lg lg:px-section py-gutter-lg border-b border-light-surface-container-lowest/80 bg-light-surface-container-lowest/65 backdrop-blur-xl flex flex-col gap-2">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-4 w-96 max-w-full" />
        </div>
      </div>
    </>
  );
}
