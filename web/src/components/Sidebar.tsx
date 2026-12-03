"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { User } from "@/lib/types";
import { useGetProjectsPageQuery } from "@/store/api";
import { BrandMark, Icon, Skeleton } from "./ui";

const NAV = [
  { href: "/projets", label: "Projets", icon: "folder_open" },
  { href: "/kanban", label: "Tableau Kanban", icon: "view_kanban" },
  { href: "/mes-taches", label: "Mes tâches", icon: "check_circle" },
  { href: "/membres", label: "Membres", icon: "group" },
  { href: "/parametres", label: "Paramètres", icon: "settings" },
];

const LINK =
  "inline-flex items-center gap-gutter-sm px-3 py-2 rounded font-label text-label-lg transition-colors duration-state-change ease-state-change whitespace-nowrap";
const LINK_ACTIVE = "bg-light-surface-container-lowest text-light-primary border border-light-outline-variant/60";
const LINK_IDLE = "text-light-on-surface-variant border border-transparent hover:bg-light-surface-container hover:text-light-on-surface";

export function Sidebar({ user, onLogout, loggingOut }: { user: User; onLogout: () => void; loggingOut: boolean }) {
  const pathname = usePathname();
  // The three projects with the closest deadline.
  const recent = useGetProjectsPageQuery({ page: 1, limit: 3, search: "" });

  return (
    <aside className="w-full lg:w-64 lg:min-h-screen lg:sticky lg:top-0 lg:h-screen bg-light-surface-container-lowest/65 backdrop-blur-xl border-b lg:border-b-0 lg:border-r border-light-surface-container-lowest/80 flex flex-col justify-between px-gutter-md py-gutter-lg shrink-0">
      <div className="flex flex-col gap-gutter-lg">
        <div className="flex items-center justify-between px-gutter-sm">
          <Link
            href="/projets"
            className="inline-flex items-center gap-gutter-sm rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary"
          >
            <BrandMark />
            <span className="font-title text-title-md text-light-on-surface tracking-tight">Cadence</span>
          </Link>
        </div>

        <nav aria-label="Navigation principale" className="flex flex-row lg:flex-col gap-gutter-xs overflow-x-auto">
          {NAV.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`${LINK} ${active ? LINK_ACTIVE : LINK_IDLE}`}
              >
                <Icon name={item.icon} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="hidden lg:flex flex-col gap-gutter-xs pt-gutter-sm border-t border-light-outline-variant/40">
          <span className="font-label text-label-md text-light-on-surface-variant px-3 py-1">Espaces récents</span>
          {recent.isLoading &&
            [0, 1, 2].map((row) => (
              <div key={row} className="px-3 py-1.5">
                <Skeleton className="h-4 w-full" />
              </div>
            ))}
          {recent.data?.items.map((project) => (
            <Link
              key={project.id}
              href={`/kanban/${project.id}`}
              className="flex items-center justify-between gap-gutter-sm px-3 py-1.5 rounded text-light-on-surface font-body text-body-sm hover:bg-light-surface-container transition-colors duration-state-change ease-state-change"
            >
              <span className="truncate">{project.name}</span>
              <span className="font-mono text-mono-sm text-light-on-surface-variant">{project.code}</span>
            </Link>
          ))}
        </div>
      </div>

      <div className="hidden lg:flex flex-col gap-gutter-sm pt-gutter-md border-t border-light-outline-variant/40">
        <div className="flex items-center gap-gutter-sm px-2">
          <span className="w-8 h-8 rounded-full bg-light-primary text-light-on-primary font-label text-label-md inline-flex items-center justify-center shrink-0">
            {user.initials}
          </span>
          <div className="min-w-0 flex flex-col">
            <span className="font-title text-title-sm text-light-on-surface truncate">{user.name}</span>
            <span className="font-body text-body-sm text-light-on-surface-variant truncate">{user.email}</span>
          </div>
        </div>
        <button
          type="button"
          onClick={onLogout}
          disabled={loggingOut}
          className="w-full inline-flex items-center gap-gutter-sm px-3 py-2 rounded text-light-on-surface-variant font-label text-label-lg transition-colors duration-state-change ease-state-change hover:bg-light-error-container hover:text-light-on-error-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-error disabled:opacity-60"
        >
          <Icon name="logout" />
          <span>{loggingOut ? "Déconnexion…" : "Se déconnecter"}</span>
        </button>
      </div>
    </aside>
  );
}
