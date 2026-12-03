"use client";

// EDIT WINDOW OF A CARD — opened by the pencil button of a Kanban card.
//
// It uses the browser's own <dialog> element: `showModal()` puts it above the
// page, blocks what is behind, keeps the keyboard focus inside and closes on
// the Escape key. No library needed.

import { useEffect, useRef, useState, type FormEvent } from "react";
import { errorMessage, fieldErrors } from "@/lib/format";
import { TAGS, type Person, type Task } from "@/lib/types";
import { useUpdateTaskMutation, type TaskChanges } from "@/store/api";
import { Icon, INPUT, Spinner } from "./ui";

type Props = { task: Task; members: Person[]; onClose: () => void };

export function TaskEditDialog({ task, members, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [updateTask, { isLoading }] = useUpdateTaskMutation();

  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description);
  const [tag, setTag] = useState(task.tag);
  const [dueDate, setDueDate] = useState(task.dueDate ?? "");
  const [assigneeId, setAssigneeId] = useState(task.assignee ? String(task.assignee.id) : "");
  const [inReview, setInReview] = useState(task.inReview);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  // The assignee may not be a member of the project any more: keep them in the list.
  const people =
    task.assignee && !members.some((member) => member.id === task.assignee!.id)
      ? [...members, task.assignee]
      : members;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setErrors({});
    setError("");

    // Send only what really changed.
    const changes: TaskChanges = {};
    if (title.trim() !== task.title) changes.title = title.trim();
    if (description.trim() !== task.description) changes.description = description.trim();
    if (tag !== task.tag) changes.tag = tag;
    if (dueDate !== (task.dueDate ?? "")) changes.dueDate = dueDate;
    if (assigneeId !== (task.assignee ? String(task.assignee.id) : "")) {
      changes.assigneeId = assigneeId ? Number(assigneeId) : null;
    }
    if (inReview !== task.inReview) changes.inReview = inReview;

    if (Object.keys(changes).length === 0) return onClose();

    try {
      await updateTask({ task, changes }).unwrap();
      onClose();
    } catch (failure) {
      setErrors(fieldErrors(failure));
      setError(errorMessage(failure));
    }
  }

  const label = "font-label text-label-md text-light-on-surface";

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      // A click on the dark area around the window closes it.
      onClick={(event) => event.target === dialogRef.current && onClose()}
      aria-labelledby="task-edit-heading"
      className="animate-surface-enter w-full max-w-lg p-0 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant/60 shadow-[0_8px_32px_rgba(30,64,175,0.12)] backdrop:bg-light-on-surface/30 backdrop:backdrop-blur-sm"
    >
      <form onSubmit={submit} className="p-gutter-lg flex flex-col gap-gutter-md">
        <header className="flex items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-sm">
            <span className="font-mono text-mono-sm px-2 py-0.5 rounded bg-light-surface-container text-light-on-surface-variant">
              {task.key}
            </span>
            <h2 id="task-edit-heading" className="font-headline text-title-lg">
              Modifier la tâche
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="p-1 flex rounded text-light-on-surface-variant hover:bg-light-surface-container"
          >
            <Icon name="close" />
          </button>
        </header>

        <label className="flex flex-col gap-gutter-xs">
          <span className={label}>Titre</span>
          <input type="text" required maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} className={INPUT} />
        </label>

        <label className="flex flex-col gap-gutter-xs">
          <span className={label}>Description</span>
          <textarea rows={3} maxLength={300} value={description} onChange={(e) => setDescription(e.target.value)} className={INPUT} />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
          <label className="flex flex-col gap-gutter-xs">
            <span className={label}>Pôle</span>
            <select value={tag} onChange={(e) => setTag(e.target.value)} className={INPUT}>
              {TAGS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-gutter-xs">
            <span className={label}>Échéance</span>
            <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className={INPUT} />
            {errors.dueDate && <span className="font-body text-body-sm text-light-error">{errors.dueDate}</span>}
          </label>
          <label className="flex flex-col gap-gutter-xs">
            <span className={label}>Responsable</span>
            <select value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)} className={INPUT}>
              <option value="">Personne</option>
              {people.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        {task.column !== "done" && (
          <label className="flex items-center gap-gutter-sm cursor-pointer">
            <input
              type="checkbox"
              checked={inReview}
              onChange={(e) => setInReview(e.target.checked)}
              className="h-4 w-4 rounded border-light-outline-variant text-light-primary focus:ring-light-primary"
            />
            <span className="font-body text-body-md">En revue</span>
          </label>
        )}

        {error && (
          <p role="alert" className="font-body text-body-sm text-light-error">
            {error}
          </p>
        )}

        <footer className="flex items-center justify-end gap-gutter-sm pt-gutter-xs">
          <button
            type="button"
            onClick={onClose}
            className="px-gutter-md py-2 rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant font-label text-label-lg hover:bg-light-surface-container-low"
          >
            Annuler
          </button>
          <button
            type="submit"
            disabled={isLoading}
            className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container disabled:opacity-60"
          >
            {isLoading && <Spinner />}
            <span>Enregistrer</span>
          </button>
        </footer>
      </form>
    </dialog>
  );
}
