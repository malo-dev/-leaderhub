"use client";

// GESTION DES PROJETS (create, edit, delete) — mock-up:
// designtofollownext/gestion_des_projets_crud_cadence

import { useState, type FormEvent } from "react";
import { CARD, Icon, ICON_BUTTON_DANGER, INPUT, LoadError, Pagination, Skeleton, Spinner } from "@/components/ui";
import { errorMessage, fieldErrors, formatDue, plural } from "@/lib/format";
import { canEdit, PROJECT_STATUSES, type Project } from "@/lib/types";
import {
  useCreateProjectMutation,
  useDeleteProjectMutation,
  useGetMeQuery,
  useGetProjectsPageQuery,
  useUpdateProjectMutation,
  type ProjectInput,
} from "@/store/api";

const PAGE_SIZE = 6;
const EMPTY: ProjectInput = { name: "", code: "", dueDate: "", status: "Dans les temps", description: "" };
const FIELD = INPUT.replace("py-2 ", "py-2.5 ");

export default function ProjectsAdminPage() {
  const { data: me } = useGetMeQuery();
  const editor = canEdit(me);

  const [page, setPage] = useState(1);
  const list = useGetProjectsPageQuery({ page, limit: PAGE_SIZE, search: "" });

  const [createProject, creating] = useCreateProjectMutation();
  const [updateProject, updating] = useUpdateProjectMutation();
  const [deleteProject] = useDeleteProjectMutation();

  const [form, setForm] = useState<ProjectInput>(EMPTY);
  const [editing, setEditing] = useState<Project | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<{ text: string; error: boolean } | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const saving = creating.isLoading || updating.isLoading;
  const set = (field: keyof ProjectInput) => (value: string) => setForm((current) => ({ ...current, [field]: value }));

  function reset() {
    setForm(EMPTY);
    setEditing(null);
    setErrors({});
    setFeedback(null);
  }

  function startEdit(project: Project) {
    setEditing(project);
    setErrors({});
    setFeedback(null);
    setForm({
      name: project.name,
      code: project.code,
      dueDate: project.dueDate ?? "",
      status: project.status,
      description: project.description,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setErrors({});

    try {
      if (editing) {
        await updateProject({ id: editing.id, ...form }).unwrap();
        reset();
        setFeedback({ text: "Projet mis à jour.", error: false });
      } else {
        await createProject(form).unwrap();
        reset();
        setPage(1);
        setFeedback({ text: "Projet enregistré dans votre espace.", error: false });
      }
    } catch (error) {
      // 422: the API says which fields are wrong.
      setErrors(fieldErrors(error));
      setFeedback({ text: errorMessage(error), error: true });
    }
  }

  async function remove(project: Project) {
    if (!window.confirm(`Supprimer « ${project.name} » et toutes ses tâches ?`)) return;

    setDeletingId(project.id);
    try {
      await deleteProject(project.id).unwrap();
      if (editing?.id === project.id) reset();
      // Deleting the only row of the last page: go back one page.
      if (list.data && list.data.items.length === 1 && page > 1) setPage(page - 1);
    } catch (error) {
      setFeedback({ text: errorMessage(error), error: true });
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <>
      <header className="px-gutter-lg lg:px-section py-gutter-lg border-b border-light-surface-container-lowest/80 bg-light-surface-container-lowest/65 backdrop-blur-xl flex flex-col gap-1">
        <span className="font-label text-label-md text-light-secondary">Administration · Projets</span>
        <h1 className="font-headline text-headline-lg text-light-on-surface">Créer ou modifier un projet</h1>
      </header>

      <main className="flex-1 px-gutter-lg lg:px-section py-gutter-xl grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start max-w-6xl w-full">
        <section
          aria-labelledby="crud-project-heading"
          className={`lg:col-span-5 p-gutter-lg ${CARD} shadow-[0_8px_24px_-4px_rgba(26,27,34,0.06)] flex flex-col gap-gutter-md`}
        >
          <h2 id="crud-project-heading" className="font-headline text-title-lg text-light-on-surface">
            {editing ? `Modifier ${editing.code}` : "Nouveau projet"}
          </h2>

          {!editor && (
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Votre rôle (Client) permet de consulter les projets, pas de les modifier.
            </p>
          )}

          <form onSubmit={submit} className="flex flex-col gap-gutter-md">
            <fieldset disabled={!editor || saving} className="contents">
              <Field label="Nom du projet" error={errors.name}>
                <input type="text" required maxLength={80} placeholder="Ex. Refonte Site Vitrine" value={form.name} onChange={(e) => set("name")(e.target.value)} className={FIELD} />
              </Field>

              <div className="grid grid-cols-2 gap-gutter-md">
                <Field label="Code clé (3 lettres)" error={errors.code}>
                  <input type="text" required maxLength={4} placeholder="RSV" value={form.code} onChange={(e) => set("code")(e.target.value.toUpperCase())} className={`${FIELD} font-mono text-mono-sm uppercase`} />
                </Field>
                <Field label="Échéance" error={errors.dueDate}>
                  <input type="date" value={form.dueDate} onChange={(e) => set("dueDate")(e.target.value)} className={FIELD} />
                </Field>
              </div>

              <Field label={editing ? "Statut" : "Statut initial"} error={errors.status}>
                <select value={form.status} onChange={(e) => set("status")(e.target.value)} className={FIELD}>
                  {PROJECT_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Description courte">
                <textarea rows={3} maxLength={300} placeholder="Objectif principal et livrables attendus…" value={form.description} onChange={(e) => set("description")(e.target.value)} className={INPUT} />
              </Field>

              {feedback && (
                <p role="status" className={`font-body text-body-sm ${feedback.error ? "text-light-error" : "text-light-secondary"}`}>
                  {feedback.text}
                </p>
              )}

              <div className="flex items-center gap-gutter-sm pt-gutter-xs">
                <button
                  type="submit"
                  className="flex-1 inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors duration-state-change ease-state-change disabled:opacity-60"
                >
                  {saving && <Spinner />}
                  <span>{editing ? "Mettre à jour le projet" : "Enregistrer le projet"}</span>
                </button>
                <button
                  type="button"
                  onClick={reset}
                  className="inline-flex items-center justify-center px-gutter-md py-2.5 rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant font-label text-label-lg hover:bg-light-surface-container-low transition-colors duration-state-change ease-state-change disabled:opacity-60"
                >
                  <span>{editing ? "Annuler" : "Réinitialiser"}</span>
                </button>
              </div>
            </fieldset>
          </form>
        </section>

        <section aria-labelledby="existing-projects-heading" className="lg:col-span-7 flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between">
            <h2 id="existing-projects-heading" className="font-headline text-title-lg text-light-on-surface">
              Projets enregistrés
            </h2>
            <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
              {list.data ? plural(list.data.total, "projet") : "…"}
            </span>
          </div>

          {list.isError && <LoadError message={errorMessage(list.error)} onRetry={list.refetch} />}

          <div className={`flex flex-col gap-gutter-sm transition-opacity duration-state-change ${list.isFetching && !list.isLoading ? "opacity-60" : ""}`}>
            {list.isLoading &&
              Array.from({ length: PAGE_SIZE }, (_, row) => (
                <div key={row} className={`p-gutter-md ${CARD} flex items-center gap-gutter-md`}>
                  <Skeleton className="h-7 w-12" />
                  <div className="flex-1 flex flex-col gap-2">
                    <Skeleton className="h-4 w-1/2" />
                    <Skeleton className="h-3 w-1/3" />
                  </div>
                </div>
              ))}

            {list.data?.items.map((project) => (
              <article
                key={project.id}
                className={`p-gutter-md ${CARD} flex items-center justify-between gap-gutter-md ${editing?.id === project.id ? "border-light-primary/50" : ""} ${deletingId === project.id ? "opacity-50" : ""}`}
              >
                <div className="flex items-center gap-gutter-md min-w-0">
                  <span className="font-mono text-mono-sm px-2 py-1 rounded bg-light-surface-container text-light-on-surface-variant shrink-0">
                    {project.code}
                  </span>
                  <div className="min-w-0">
                    <h3 className="font-title text-title-sm text-light-on-surface truncate">{project.name}</h3>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      Échéance : {formatDue(project.dueDate)} · {project.status}
                    </p>
                  </div>
                </div>
                {editor && (
                  <div className="flex items-center gap-gutter-xs shrink-0">
                    <button
                      type="button"
                      onClick={() => startEdit(project)}
                      aria-label={`Modifier ${project.name}`}
                      className="p-2 rounded text-light-on-surface-variant hover:bg-light-surface-container hover:text-light-primary flex"
                    >
                      <Icon name="edit" />
                    </button>
                    <button
                      type="button"
                      onClick={() => remove(project)}
                      disabled={deletingId === project.id}
                      aria-label={`Supprimer ${project.name}`}
                      className={`p-2 flex ${ICON_BUTTON_DANGER}`}
                    >
                      <Icon name="delete" />
                    </button>
                  </div>
                )}
              </article>
            ))}

            {list.data?.items.length === 0 && (
              <p className="py-gutter-xl text-center font-body text-body-md text-light-on-surface-variant">
                Aucun projet enregistré.
              </p>
            )}
          </div>

          <Pagination page={page} pages={list.data?.pages ?? 1} onChange={setPage} busy={list.isFetching} />
        </section>
      </main>
    </>
  );
}

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-gutter-xs">
      <span className="font-label text-label-md text-light-on-surface">{label}</span>
      {children}
      {error && <span className="font-body text-body-sm text-light-error">{error}</span>}
    </label>
  );
}
