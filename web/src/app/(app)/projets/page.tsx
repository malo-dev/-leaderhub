"use client";

// TABLEAU DE BORD — mock-up: designtofollownext/tableau_de_bord_cadence
//
// Two techniques keep this list fast even with thousands of projects:
//  1. INFINITE LOADING — the API sends 20 projects at a time; the next page is
//     asked for only when the user reaches the bottom of the list.
//  2. VIRTUALIZATION — only the rows visible in the window exist in the page.
//     With 5 000 projects loaded, the browser still draws about 15 rows.

import { useWindowVirtualizer } from "@tanstack/react-virtual";
import Link from "next/link";
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { BUTTON_PRIMARY, CARD, Icon, LoadError, Skeleton, Spinner, StatusBadge } from "@/components/ui";
import { errorMessage, formatDue, plural } from "@/lib/format";
import { useDebounced } from "@/lib/hooks";
import { canEdit, type Project } from "@/lib/types";
import { useGetMeQuery, useGetProjectsInfiniteInfiniteQuery, useGetStatsQuery } from "@/store/api";

const ROW_GAP = 8; // gap-gutter-sm
const ROW_HEIGHT = 78; // first guess; each row is measured once drawn

export default function DashboardPage() {
  const { data: me } = useGetMeQuery();
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounced(search.trim());

  const projects = useGetProjectsInfiniteInfiniteQuery({ search: debouncedSearch });
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = projects;

  // The pages received so far, as one flat list.
  const rows = useMemo(() => projects.data?.pages.flatMap((page) => page.items) ?? [], [projects.data]);
  const total = projects.data?.pages[0]?.total ?? 0;

  // Distance between the top of the page and the list (the virtualizer needs it).
  const listRef = useRef<HTMLDivElement>(null);
  const [listTop, setListTop] = useState(0);
  useLayoutEffect(() => {
    const update = () => setListTop(listRef.current?.offsetTop ?? 0);
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  const virtualizer = useWindowVirtualizer({
    count: rows.length,
    estimateSize: () => ROW_HEIGHT,
    gap: ROW_GAP,
    overscan: 6,
    scrollMargin: listTop,
  });

  const visibleRows = virtualizer.getVirtualItems();
  const lastVisibleIndex = visibleRows.at(-1)?.index ?? -1;

  // Reaching the last rows already loaded -> ask for the next page.
  useEffect(() => {
    if (lastVisibleIndex >= rows.length - 5 && hasNextPage && !isFetchingNextPage) {
      fetchNextPage();
    }
  }, [lastVisibleIndex, rows.length, hasNextPage, isFetchingNextPage, fetchNextPage]);

  const searching = projects.isFetching && !isFetchingNextPage && !projects.isLoading;

  return (
    <>
      <header className="px-gutter-lg lg:px-section py-gutter-lg border-b border-light-surface-container-lowest/80 bg-light-surface-container-lowest/65 backdrop-blur-xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-md">
        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-headline-lg text-light-on-surface">Projets</h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Vue d&apos;ensemble de vos espaces actifs et de leur avancement.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <label className="relative flex items-center">
            <span className="sr-only">Filtrer les projets</span>
            <span className="text-light-on-surface-variant absolute left-3 pointer-events-none flex">
              <Icon name="search" />
            </span>
            <input
              type="search"
              placeholder="Filtrer les projets..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="w-56 sm:w-64 pl-9 pr-3 py-2 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface placeholder:text-light-on-surface-variant/70 font-body text-body-md transition-colors duration-state-change ease-state-change focus:outline-none focus:border-light-primary focus:ring-2 focus:ring-light-primary/15"
            />
          </label>

          {canEdit(me) && (
            <Link href="/projets/gestion" className={BUTTON_PRIMARY}>
              <Icon name="add" />
              <span>Nouveau projet</span>
            </Link>
          )}
        </div>
      </header>

      <main className="flex-1 px-gutter-lg lg:px-section py-gutter-xl flex flex-col gap-gutter-xl max-w-6xl w-full">
        <StatsBand />

        <section aria-labelledby="projects-list-heading" className="flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between gap-gutter-md">
            <h2 id="projects-list-heading" className="font-headline text-title-lg text-light-on-surface">
              Tous les projets
            </h2>
            <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums" aria-live="polite">
              {projects.isLoading ? "…" : plural(total, "projet")}
            </span>
          </div>

          {projects.isLoading && (
            <div className="flex flex-col gap-gutter-sm" aria-busy="true">
              {[0, 1, 2, 3].map((row) => (
                <div key={row} className={`${CARD} p-gutter-md flex items-center gap-gutter-md`}>
                  <Skeleton className="h-7 w-12" />
                  <div className="flex-1 flex flex-col gap-2">
                    <Skeleton className="h-4 w-1/3" />
                    <Skeleton className="h-3 w-1/4" />
                  </div>
                  <Skeleton className="h-5 w-24 rounded-full" />
                </div>
              ))}
            </div>
          )}

          {projects.isError && <LoadError message={errorMessage(projects.error)} onRetry={projects.refetch} />}

          {/* The tall empty box has the height of the whole list; only the
              visible rows are placed inside it, at their exact position. */}
          <div
            ref={listRef}
            className={`relative transition-opacity duration-state-change ${searching ? "opacity-60" : ""}`}
            style={{ height: virtualizer.getTotalSize() }}
          >
            {visibleRows.map((item) => (
              <div
                key={rows[item.index]!.id}
                ref={virtualizer.measureElement}
                data-index={item.index}
                className="absolute top-0 left-0 w-full"
                style={{ transform: `translateY(${item.start - virtualizer.options.scrollMargin}px)` }}
              >
                <ProjectRow project={rows[item.index]!} />
              </div>
            ))}
          </div>

          {isFetchingNextPage && (
            <p className="flex items-center justify-center gap-gutter-sm py-gutter-sm font-body text-body-sm text-light-on-surface-variant">
              <Spinner />
              <span>Chargement de la suite…</span>
            </p>
          )}

          {projects.isSuccess && rows.length === 0 && (
            <p className="py-gutter-xl text-center font-body text-body-md text-light-on-surface-variant">
              {debouncedSearch ? "Aucun projet ne correspond à votre recherche." : "Aucun projet pour le moment."}
            </p>
          )}
        </section>
      </main>
    </>
  );
}

function StatsBand() {
  const stats = useGetStatsQuery();
  const tiles = [
    { label: "Projets actifs", value: stats.data?.activeProjects, accent: false },
    { label: "Tâches en cours", value: stats.data?.tasksInProgress, accent: false },
    { label: "Échéances cette semaine", value: stats.data?.dueThisWeek, accent: true },
  ];

  return (
    <section aria-label="Synthèse d'activité" className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
      {tiles.map((tile) => (
        <div key={tile.label} className={`p-gutter-md ${CARD} flex flex-col gap-1`}>
          <span className="font-label text-label-md text-light-on-surface-variant">{tile.label}</span>
          {tile.value === undefined ? (
            <Skeleton className="h-8 w-12 my-1" />
          ) : (
            <span className={`font-headline text-headline-md tabular-nums ${tile.accent ? "text-light-primary" : "text-light-on-surface"}`}>
              {tile.value}
            </span>
          )}
        </div>
      ))}
    </section>
  );
}

const AVATAR_TONES = ["text-light-primary", "text-light-secondary", "text-light-on-surface-variant"];

// `memo`: a row is drawn again only when its own project changes, not each
// time the list scrolls.
const ProjectRow = memo(function ProjectRow({ project }: { project: Project }) {
  return (
    <Link
      href={`/kanban/${project.id}`}
      className={`p-gutter-md ${CARD} transition-colors duration-state-change ease-state-change hover:border-light-primary/50 hover:bg-light-surface-container-low focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary grid grid-cols-1 md:grid-cols-12 items-center gap-gutter-md cursor-pointer`}
    >
      <div className="md:col-span-5 flex items-center gap-gutter-md min-w-0">
        <span className="font-mono text-mono-sm px-2 py-1 rounded bg-light-surface-container text-light-on-surface-variant shrink-0">
          {project.code}
        </span>
        <div className="flex flex-col min-w-0">
          <h3 className="font-title text-title-sm text-light-on-surface truncate">{project.name}</h3>
          <p className="font-body text-body-sm text-light-on-surface-variant truncate">{project.description || "—"}</p>
        </div>
      </div>

      <div className="md:col-span-3 flex items-center gap-gutter-sm">
        <StatusBadge status={project.status} />
      </div>

      <div className="md:col-span-2 flex items-center gap-gutter-sm">
        <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
          {project.tasksDone} / {plural(project.tasksTotal, "tâche")}
        </span>
      </div>

      <div className="md:col-span-2 flex items-center justify-between md:justify-end gap-gutter-md">
        <span className="font-label text-label-md text-light-on-surface-variant tabular-nums">{formatDue(project.dueDate)}</span>
        <div className="flex items-center -space-x-1.5">
          {project.members.slice(0, 3).map((member, index) => (
            <span
              key={member.id}
              title={member.name}
              className={`w-6 h-6 rounded-full bg-light-surface-container border border-light-surface-container-lowest font-label text-label-sm inline-flex items-center justify-center ${AVATAR_TONES[index]}`}
            >
              {member.initials}
            </span>
          ))}
        </div>
      </div>
    </Link>
  );
});
