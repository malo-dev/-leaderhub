"use client";

// MES TÂCHES — the cards assigned to the logged-in user, in every project.
// The link exists in the dashboard mock-up; the screen follows the same style.

import Link from "next/link";
import { useState } from "react";
import { Badge, CARD, Icon, LoadError, Pagination, Skeleton } from "@/components/ui";
import { errorMessage, formatDue, plural } from "@/lib/format";
import { canEdit, COLUMNS, type Task } from "@/lib/types";
import { useGetMeQuery, useGetMyTasksQuery, useMoveTaskMutation } from "@/store/api";

const PAGE_SIZE = 10;
const COLUMN_LABEL = Object.fromEntries(COLUMNS.map((column) => [column.key, column.label]));

/** True when the date is before today (ISO dates compare like text). */
function isLate(task: Task) {
  if (!task.dueDate || task.column === "done") return false;
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  return task.dueDate < today;
}

export default function MyTasksPage() {
  const { data: me } = useGetMeQuery();
  const [page, setPage] = useState(1);
  const [showDone, setShowDone] = useState(false);

  const tasks = useGetMyTasksQuery({ page, limit: PAGE_SIZE, done: showDone });
  const [moveTask] = useMoveTaskMutation();
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState("");

  async function finish(task: Task) {
    setError("");
    setBusyId(task.id);
    try {
      await moveTask({ task, to: "done" }).unwrap();
      // Finishing the only row of the last page: go back one page.
      if (!showDone && tasks.data?.items.length === 1 && page > 1) setPage(page - 1);
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <header className="px-gutter-lg lg:px-section py-gutter-lg border-b border-light-surface-container-lowest/80 bg-light-surface-container-lowest/65 backdrop-blur-xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-md">
        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-headline-lg text-light-on-surface">Mes tâches</h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Les tâches qui vous sont assignées, de la plus urgente à la moins urgente.
          </p>
        </div>
        <label className="flex items-center gap-gutter-sm cursor-pointer">
          <input
            type="checkbox"
            checked={showDone}
            onChange={(event) => {
              setShowDone(event.target.checked);
              setPage(1);
            }}
            className="h-4 w-4 rounded border-light-outline-variant text-light-primary focus:ring-light-primary"
          />
          <span className="font-label text-label-lg text-light-on-surface">Afficher les tâches terminées</span>
        </label>
      </header>

      <main className="flex-1 px-gutter-lg lg:px-section py-gutter-xl flex flex-col gap-gutter-md max-w-5xl w-full">
        <div className="flex items-center justify-between gap-gutter-md">
          <h2 className="font-headline text-title-lg text-light-on-surface">{showDone ? "Toutes mes tâches" : "À traiter"}</h2>
          <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums" aria-live="polite">
            {tasks.data ? plural(tasks.data.total, "tâche") : "…"}
          </span>
        </div>

        {error && (
          <p role="alert" className="font-body text-body-sm text-light-error">
            {error}
          </p>
        )}

        {tasks.isError && <LoadError message={errorMessage(tasks.error)} onRetry={tasks.refetch} />}

        <div className={`flex flex-col gap-gutter-sm transition-opacity duration-state-change ${tasks.isFetching && !tasks.isLoading ? "opacity-60" : ""}`}>
          {tasks.isLoading &&
            [0, 1, 2, 3].map((row) => (
              <div key={row} className={`p-gutter-md ${CARD} flex items-center gap-gutter-md`}>
                <Skeleton className="h-4 w-16" />
                <div className="flex-1 flex flex-col gap-2">
                  <Skeleton className="h-4 w-1/2" />
                  <Skeleton className="h-3 w-1/4" />
                </div>
              </div>
            ))}

          {tasks.data?.items.map((task) => (
            <article
              key={task.id}
              className={`p-gutter-md ${CARD} grid grid-cols-1 md:grid-cols-12 items-center gap-gutter-md ${busyId === task.id ? "opacity-50" : ""}`}
            >
              <div className="md:col-span-6 flex items-center gap-gutter-md min-w-0">
                <span className="font-mono text-mono-sm text-light-on-surface-variant shrink-0">{task.key}</span>
                <div className="min-w-0">
                  <h3 className="font-title text-title-sm text-light-on-surface truncate">{task.title}</h3>
                  <Link
                    href={`/kanban/${task.projectId}`}
                    className="font-body text-body-sm text-light-on-surface-variant hover:text-light-primary hover:underline truncate block"
                  >
                    {task.projectName}
                  </Link>
                </div>
              </div>

              <div className="md:col-span-3 flex items-center gap-gutter-sm">
                {task.column === "done" ? (
                  <Badge tone="success">Livré</Badge>
                ) : task.inReview ? (
                  <Badge tone="warning">En revue</Badge>
                ) : (
                  <Badge tone="neutral">{COLUMN_LABEL[task.column]}</Badge>
                )}
              </div>

              <div className="md:col-span-3 flex items-center justify-between md:justify-end gap-gutter-md">
                <span className={`font-label text-label-md tabular-nums ${isLate(task) ? "text-light-error" : "text-light-on-surface-variant"}`}>
                  {isLate(task) ? `En retard · ${formatDue(task.dueDate)}` : formatDue(task.dueDate)}
                </span>
                {canEdit(me) && task.column !== "done" && (
                  <button
                    type="button"
                    onClick={() => finish(task)}
                    disabled={busyId === task.id}
                    aria-label={`Marquer comme Terminé : ${task.title}`}
                    className="p-1.5 flex rounded text-light-on-surface-variant hover:bg-light-surface-container hover:text-success disabled:opacity-40"
                  >
                    <Icon name="check" />
                  </button>
                )}
              </div>
            </article>
          ))}

          {tasks.data?.items.length === 0 && (
            <p className="py-gutter-xl text-center font-body text-body-md text-light-on-surface-variant">
              {showDone ? "Aucune tâche ne vous est assignée." : "Rien à traiter : aucune tâche en attente ne vous est assignée."}
            </p>
          )}
        </div>

        <Pagination page={page} pages={tasks.data?.pages ?? 1} onChange={setPage} busy={tasks.isFetching} />
      </main>
    </>
  );
}
