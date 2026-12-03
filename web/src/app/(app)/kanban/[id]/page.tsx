"use client";

// VUE PROJET KANBAN — mock-up: designtofollownext/vue_projet_kanban_cadence

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { KanbanColumn } from "@/components/KanbanColumn";
import { BUTTON_PRIMARY, Icon, INPUT, LoadError, Skeleton, Spinner, StatusBadge } from "@/components/ui";
import { errorMessage, formatDue } from "@/lib/format";
import { canEdit, COLUMNS, TAGS, type ColumnKey } from "@/lib/types";
import { useCreateTaskMutation, useGetMeQuery, useGetProjectQuery } from "@/store/api";
import { useAppDispatch } from "@/store/store";
import { lastProjectOpened, saveLastProjectId } from "@/store/uiSlice";

export default function KanbanPage() {
  const projectId = Number(useParams<{ id: string }>().id);
  const dispatch = useAppDispatch();
  const { data: me } = useGetMeQuery();
  const editor = canEdit(me);

  const project = useGetProjectQuery(projectId, { skip: !Number.isInteger(projectId) });
  const [formOpen, setFormOpen] = useState(false);

  // Remember this board: the sidebar link "Tableau Kanban" comes back to it.
  const found = project.isSuccess;
  const missing = (project.error as { status?: unknown } | undefined)?.status === 404;
  useEffect(() => {
    if (found) {
      dispatch(lastProjectOpened(projectId));
      saveLastProjectId(projectId);
    } else if (missing) {
      saveLastProjectId(null);
    }
  }, [found, missing, projectId, dispatch]);

  if (project.isError || !Number.isInteger(projectId)) {
    return (
      <div className="p-section flex flex-col gap-gutter-md items-start">
        {missing || !Number.isInteger(projectId) ? (
          <p className="font-body text-body-md text-light-on-surface-variant">Ce projet n&apos;existe pas ou a été supprimé.</p>
        ) : (
          <LoadError message={errorMessage(project.error)} onRetry={project.refetch} />
        )}
        <Link href="/projets" className="font-label text-label-lg text-light-primary hover:underline">
          Retour aux projets
        </Link>
      </div>
    );
  }

  const data = project.data;

  return (
    <>
      <header className="px-gutter-lg lg:px-section py-gutter-lg border-b border-light-surface-container-lowest/80 bg-light-surface-container-lowest/65 backdrop-blur-xl flex flex-col gap-gutter-md">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-md">
          {data ? (
            <div className="flex flex-col gap-1 min-w-0">
              <div className="flex flex-wrap items-center gap-gutter-sm">
                <span className="font-mono text-mono-sm px-2 py-0.5 rounded bg-light-surface-container text-light-on-surface-variant">
                  {data.code}
                </span>
                <span className="font-label text-label-md text-light-on-surface-variant">
                  {[data.description.split(" · ")[0], data.dueDate && `Échéance ${formatDue(data.dueDate)}`]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
                <StatusBadge status={data.status} />
              </div>
              <h1 className="font-headline text-headline-lg text-light-on-surface truncate">{data.name}</h1>
            </div>
          ) : (
            <div className="flex flex-col gap-2" aria-busy="true">
              <Skeleton className="h-5 w-64" />
              <Skeleton className="h-8 w-80 max-w-full" />
            </div>
          )}

          {editor && (
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <button type="button" onClick={() => setFormOpen((open) => !open)} aria-expanded={formOpen} className={BUTTON_PRIMARY}>
                <Icon name={formOpen ? "close" : "add"} />
                <span>Nouvelle tâche</span>
              </button>
            </div>
          )}
        </div>

        {formOpen && editor && <QuickTaskForm projectId={projectId} onDone={() => setFormOpen(false)} />}
      </header>

      <main className="flex-1 px-gutter-lg lg:px-section py-gutter-xl">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-lg items-start">
          {COLUMNS.map((column) => (
            <KanbanColumn
              key={column.key}
              projectId={projectId}
              column={column.key}
              label={column.label}
              editable={editor}
              members={data?.members ?? []}
            />
          ))}
        </div>
      </main>
    </>
  );
}

function QuickTaskForm({ projectId, onDone }: { projectId: number; onDone: () => void }) {
  const [createTask, { isLoading }] = useCreateTaskMutation();
  const [title, setTitle] = useState("");
  const [column, setColumn] = useState<ColumnKey>("todo");
  const [tag, setTag] = useState<string>("Design");
  const [error, setError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!title.trim()) return;

    try {
      await createTask({ projectId, title: title.trim(), column, tag }).unwrap();
      setTitle("");
      onDone();
    } catch (failure) {
      setError(errorMessage(failure));
    }
  }

  return (
    <form
      onSubmit={submit}
      className="animate-surface-enter p-gutter-md rounded-md bg-light-surface-container-low border border-light-outline-variant/60 grid grid-cols-1 sm:grid-cols-12 gap-gutter-sm items-end"
    >
      <label className="sm:col-span-5 flex flex-col gap-1">
        <span className="font-label text-label-md text-light-on-surface">Titre de la tâche</span>
        <input
          type="text"
          required
          autoFocus
          maxLength={120}
          placeholder="Ex. Valider les icônes de navigation"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          className={INPUT}
        />
      </label>
      <label className="sm:col-span-3 flex flex-col gap-1">
        <span className="font-label text-label-md text-light-on-surface">Colonne</span>
        <select value={column} onChange={(event) => setColumn(event.target.value as ColumnKey)} className={INPUT}>
          {COLUMNS.map((option) => (
            <option key={option.key} value={option.key}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
      <label className="sm:col-span-2 flex flex-col gap-1">
        <span className="font-label text-label-md text-light-on-surface">Pôle</span>
        <select value={tag} onChange={(event) => setTag(event.target.value)} className={INPUT}>
          {TAGS.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </label>
      <div className="sm:col-span-2 flex items-center gap-gutter-xs">
        <button
          type="submit"
          disabled={isLoading}
          className="w-full inline-flex items-center justify-center gap-gutter-sm px-3 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors duration-state-change ease-state-change disabled:opacity-60"
        >
          {isLoading && <Spinner />}
          <span>Ajouter</span>
        </button>
      </div>
      {error && (
        <p role="alert" className="sm:col-span-12 font-body text-body-sm text-light-error">
          {error}
        </p>
      )}
    </form>
  );
}
