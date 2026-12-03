"use client";

// ONE COLUMN OF THE BOARD.
//
// The column is a scrolling box. Inside it:
//  - VIRTUALIZATION: only the cards in view exist in the page. Cards do not
//    all have the same height (some have a description), so each card is
//    measured once drawn (`measureElement`).
//  - DRAG AND DROP: a card can be dragged to another column (native browser
//    drag and drop, no library). It arrives at the top of that column.
//  - INFINITE LOADING: 20 cards per request; the next slice is asked for when
//    the user gets near the bottom of the column.

import { useVirtualizer } from "@tanstack/react-virtual";
import { memo, useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { errorMessage, formatDue } from "@/lib/format";
import type { ColumnKey, Person, Task } from "@/lib/types";
import { useDeleteTaskMutation, useGetTasksInfiniteQuery, useMoveTaskMutation } from "@/store/api";
import { TaskEditDialog } from "./TaskEditDialog";
import { Badge, CARD, Icon, ICON_BUTTON_DANGER, Skeleton, Spinner } from "./ui";

const CARD_GAP = 8; // gap-gutter-sm
const CARD_HEIGHT = 132; // first guess before measuring

/** Where the arrow of a card sends it. */
const NEXT_COLUMN: Record<ColumnKey, { to: ColumnKey; icon: string; label: string; hover: string } | null> = {
  todo: { to: "doing", icon: "arrow_forward", label: "Déplacer vers En cours", hover: "hover:text-light-primary" },
  doing: { to: "done", icon: "check", label: "Marquer comme Terminé", hover: "hover:text-success" },
  done: null,
};

// DRAG AND DROP — the card being dragged. The browser does not let us read
// the dragged data while the card is still in the air (only on drop), so we
// keep it here, shared by the three columns.
let draggedTask: Task | null = null;

type Props = {
  projectId: number;
  column: ColumnKey;
  label: string;
  editable: boolean;
  /** The people a card can be assigned to. */
  members: Person[];
};

export function KanbanColumn({ projectId, column, label, editable, members }: Props) {
  const tasks = useGetTasksInfiniteQuery({ projectId, column });
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = tasks;

  const [moveTask] = useMoveTaskMutation();
  const [deleteTask] = useDeleteTaskMutation();
  const [error, setError] = useState("");
  // True while a card from ANOTHER column is held above this one.
  const [dropTarget, setDropTarget] = useState(false);
  // The card whose edit window is open (null: none).
  const [editing, setEditing] = useState<Task | null>(null);

  const cards = useMemo(() => tasks.data?.pages.flatMap((slice) => slice.items) ?? [], [tasks.data]);
  const total = tasks.data?.pages[0]?.total;

  const scrollRef = useRef<HTMLDivElement>(null);
  const virtualizer = useVirtualizer({
    count: cards.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => CARD_HEIGHT,
    getItemKey: (index) => cards[index]!.id,
    gap: CARD_GAP,
    overscan: 4,
  });

  const visibleCards = virtualizer.getVirtualItems();
  const lastVisibleIndex = visibleCards.at(-1)?.index ?? -1;

  useEffect(() => {
    if (lastVisibleIndex >= cards.length - 4 && hasNextPage && !isFetchingNextPage) {
      fetchNextPage();
    }
  }, [lastVisibleIndex, cards.length, hasNextPage, isFetchingNextPage, fetchNextPage]);

  // `useCallback` keeps the same function between renders, so the memoized
  // cards are not drawn again for nothing.
  const onMove = useCallback(
    (task: Task, to: ColumnKey) => {
      setError("");
      moveTask({ task, to })
        .unwrap()
        .catch((failure) => setError(errorMessage(failure, "Le déplacement a échoué.")));
    },
    [moveTask],
  );

  const onDelete = useCallback(
    (task: Task) => {
      setError("");
      deleteTask(task)
        .unwrap()
        .catch((failure) => setError(errorMessage(failure, "La suppression a échoué.")));
    },
    [deleteTask],
  );

  // A column accepts a card only if it comes from another column.
  const accepts = () => editable && draggedTask !== null && draggedTask.column !== column;

  function onDragOver(event: DragEvent<HTMLElement>) {
    if (!accepts()) return;
    event.preventDefault(); // without this line the browser refuses the drop
    event.dataTransfer.dropEffect = "move";
    setDropTarget(true);
  }

  function onDragLeave(event: DragEvent<HTMLElement>) {
    // Moving over a child (a card) also fires "leave": ignore those.
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropTarget(false);
  }

  function onDrop(event: DragEvent<HTMLElement>) {
    setDropTarget(false);
    if (!accepts()) return;
    event.preventDefault();
    onMove(draggedTask!, column); // same optimistic move as the arrow button
    draggedTask = null;
  }

  const headingId = `col-${column}-heading`;

  return (
    <section
      aria-labelledby={headingId}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      className={`backdrop-blur-lg rounded-md p-gutter-md border flex flex-col gap-gutter-sm transition-colors duration-state-change ease-state-change ${dropTarget ? "bg-light-surface-container-lowest/75 border-light-primary/60 ring-2 ring-light-primary/20" : "bg-light-surface-container-lowest/45 border-light-surface-container-lowest/75"}`}
    >
      <div className="flex items-center justify-between gap-gutter-sm px-1 pb-1">
        <h2 id={headingId} className="font-title text-title-sm text-light-on-surface">
          {label}
        </h2>
        <span
          role="status"
          className="inline-flex items-center justify-center min-w-[24px] h-6 px-2 rounded-full bg-light-surface-container-lowest text-light-on-surface-variant font-mono text-mono-sm tabular-nums"
        >
          <span>{total ?? "…"}</span>
        </span>
      </div>

      {error && (
        <p role="alert" className="px-1 font-body text-body-sm text-light-error">
          {error}
        </p>
      )}

      {tasks.isLoading && (
        <div className="flex flex-col gap-gutter-sm" aria-busy="true">
          {[0, 1].map((row) => (
            <div key={row} className={`p-gutter-md ${CARD} flex flex-col gap-gutter-sm`}>
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-4 w-4/5" />
              <Skeleton className="h-3 w-1/3" />
            </div>
          ))}
        </div>
      )}

      {tasks.isError && (
        <button type="button" onClick={() => tasks.refetch()} className="px-1 text-left font-body text-body-sm text-light-error hover:underline">
          {errorMessage(tasks.error)} Réessayer
        </button>
      )}

      {tasks.isSuccess && cards.length === 0 && (
        <p className="px-1 py-gutter-md font-body text-body-sm text-light-on-surface-variant">
          {dropTarget ? "Déposer ici." : "Aucune tâche."}
        </p>
      )}

      {/* The scrolling box. `-mx-1 px-1` leaves room for the focus outlines. */}
      <div ref={scrollRef} className="max-h-[calc(100vh-15rem)] min-h-0 overflow-y-auto -mx-1 px-1">
        <div className="relative" style={{ height: virtualizer.getTotalSize() }}>
          {visibleCards.map((item) => {
            const task = cards[item.index]!;
            return (
              <div
                key={task.id}
                ref={virtualizer.measureElement}
                data-index={item.index}
                className="absolute top-0 left-0 w-full"
                style={{ transform: `translateY(${item.start}px)` }}
              >
                <TaskCard task={task} editable={editable} onMove={onMove} onDelete={onDelete} onEdit={setEditing} />
              </div>
            );
          })}
        </div>

        {isFetchingNextPage && (
          <p className="flex items-center justify-center gap-gutter-sm py-gutter-sm font-body text-body-sm text-light-on-surface-variant">
            <Spinner />
            <span>Chargement…</span>
          </p>
        )}
      </div>

      {editing && <TaskEditDialog task={editing} members={members} onClose={() => setEditing(null)} />}
    </section>
  );
}

type CardProps = {
  task: Task;
  editable: boolean;
  onMove: (task: Task, to: ColumnKey) => void;
  onDelete: (task: Task) => void;
  onEdit: (task: Task) => void;
};

const TaskCard = memo(function TaskCard({ task, editable, onMove, onDelete, onEdit }: CardProps) {
  const next = NEXT_COLUMN[task.column];
  const done = task.column === "done";
  const [dragging, setDragging] = useState(false);

  return (
    <article
      draggable={editable}
      onDragStart={(event) => {
        draggedTask = task;
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", task.key); // Firefox needs some data
        setDragging(true);
      }}
      onDragEnd={() => {
        draggedTask = null;
        setDragging(false);
      }}
      className={`p-gutter-md ${CARD} ${done ? "" : "shadow-[0_8px_24px_-4px_rgba(26,27,34,0.06)]"} flex flex-col gap-gutter-sm ${editable ? "cursor-grab active:cursor-grabbing" : ""} ${dragging ? "opacity-40" : ""}`}
    >
      <header className="flex items-center justify-between gap-gutter-sm">
        <span className="font-mono text-mono-sm text-light-on-surface-variant">{task.key}</span>
        {done ? (
          <Badge tone="success">Livré</Badge>
        ) : task.inReview ? (
          <Badge tone="warning">En revue</Badge>
        ) : (
          <span className="font-label text-label-sm px-2 py-0.5 rounded-full bg-light-surface-container text-light-on-surface-variant">
            {task.tag}
          </span>
        )}
      </header>

      <div>
        <h3 className="font-title text-title-sm text-light-on-surface">{task.title}</h3>
        {task.description && <p className="font-body text-body-sm text-light-on-surface-variant mt-1">{task.description}</p>}
      </div>

      <footer className="flex items-center justify-between pt-1">
        <span className="flex items-center gap-gutter-sm">
          <span className="font-label text-label-md text-light-on-surface-variant tabular-nums">{formatDue(task.dueDate)}</span>
          {task.assignee && (
            <span
              title={`Assigné à ${task.assignee.name}`}
              className="w-6 h-6 rounded-full bg-light-surface-container text-light-primary font-label text-label-sm inline-flex items-center justify-center"
            >
              {task.assignee.initials}
            </span>
          )}
        </span>
        {editable && (
          <div className="flex items-center gap-gutter-xs">
            <button
              type="button"
              onClick={() => onEdit(task)}
              aria-label={`Modifier la tâche : ${task.title}`}
              className="p-1 flex rounded text-light-on-surface-variant hover:bg-light-surface-container hover:text-light-primary"
            >
              <Icon name="edit" size={16} />
            </button>
            {next && (
              <button
                type="button"
                onClick={() => onMove(task, next.to)}
                aria-label={`${next.label} : ${task.title}`}
                className={`p-1 flex rounded text-light-on-surface-variant hover:bg-light-surface-container ${next.hover}`}
              >
                <Icon name={next.icon} size={16} />
              </button>
            )}
            <button
              type="button"
              onClick={() => onDelete(task)}
              aria-label={`Supprimer la tâche : ${task.title}`}
              className={`p-1 flex ${ICON_BUTTON_DANGER}`}
            >
              <Icon name="delete" size={16} />
            </button>
          </div>
        )}
      </footer>
    </article>
  );
});
