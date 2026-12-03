// TASKS — database access for the cards of the Kanban board.

import { db } from "../../database/connection";
import { HttpError } from "../../http/responses";
import { isIsoDate } from "../projects/service";
import { initials } from "../users/service";

export const COLUMNS = ["todo", "doing", "done"] as const;
export const TAGS = ["Design", "Produit", "Tech"] as const;

type TaskRow = {
  id: number;
  project_id: number;
  number: number;
  title: string;
  description: string | null;
  column_key: string;
  tag: string;
  in_review: number;
  due_date: string | null;
  assignee_id: number | null;
  assignee_name: string | null;
  project_code: string;
  project_name: string;
};

const SELECT_TASK = `
  SELECT t.*, u.name AS assignee_name, p.code AS project_code, p.name AS project_name
  FROM tasks t
  JOIN projects p ON p.id = t.project_id
  LEFT JOIN users u ON u.id = t.assignee_id
`;

function toTask(row: TaskRow) {
  return {
    id: row.id,
    projectId: row.project_id,
    projectName: row.project_name,
    key: `${row.project_code}-${row.number}`, // "CAD-14"
    title: row.title,
    description: row.description ?? "",
    column: row.column_key,
    tag: row.tag,
    inReview: row.in_review === 1,
    dueDate: row.due_date,
    assignee: row.assignee_name
      ? { id: row.assignee_id!, name: row.assignee_name, initials: initials(row.assignee_name) }
      : null,
  };
}

export function isColumn(value: string): value is (typeof COLUMNS)[number] {
  return COLUMNS.includes(value as (typeof COLUMNS)[number]);
}

/**
 * One slice of a column. Cards move and disappear all the time, so instead of
 * page numbers we use a cursor: "give me the cards after this one". Unlike
 * OFFSET, a cursor never skips or repeats a card when the column changes
 * between two requests, and stays fast on very long columns.
 */
export function listTasks(projectId: number, column: string, limit: number, after: string | null) {
  // The cursor is "position:id" of the last card already received.
  const [afterPosition, afterId] = (after ?? "").split(":").map(Number);
  const hasCursor = after !== null && Number.isFinite(afterPosition) && Number.isFinite(afterId);

  const rows = db
    .query(
      `${SELECT_TASK}
       WHERE t.project_id = ?1 AND t.column_key = ?2
         AND (?3 = 0 OR t.position > ?4 OR (t.position = ?4 AND t.id > ?5))
       ORDER BY t.position, t.id LIMIT ?6`,
    )
    .all(projectId, column, hasCursor ? 1 : 0, afterPosition ?? 0, afterId ?? 0, limit + 1) as
    (TaskRow & { position: number })[];

  // We asked for one extra row only to know whether more cards follow.
  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const last = page.at(-1);

  const { total } = db
    .query("SELECT count(*) AS total FROM tasks WHERE project_id = ? AND column_key = ?")
    .get(projectId, column) as { total: number };

  return {
    items: page.map(toTask),
    total,
    nextCursor: hasMore && last ? `${last.position}:${last.id}` : null,
  };
}

/**
 * "Mes tâches": the cards assigned to one user, in every project.
 * The most urgent first; cards without a date come last.
 */
export function listMyTasks(userId: number, includeDone: boolean, limit: number, offset: number) {
  const where = `WHERE t.assignee_id = ?1 ${includeDone ? "" : "AND t.column_key <> 'done'"}`;

  const rows = db
    .query(`${SELECT_TASK} ${where} ORDER BY t.due_date IS NULL, t.due_date, t.id LIMIT ?2 OFFSET ?3`)
    .all(userId, limit, offset) as TaskRow[];

  const { total } = db.query(`SELECT count(*) AS total FROM tasks t ${where}`).get(userId) as {
    total: number;
  };

  return { items: rows.map(toTask), total };
}

export function findTask(id: number) {
  const row = db.query(`${SELECT_TASK} WHERE t.id = ?`).get(id) as TaskRow | null;
  if (!row) throw new HttpError(404, "Tâche introuvable.");
  return toTask(row);
}

/** A position that puts a card above every other card of the column. */
function topPosition(projectId: number, column: string) {
  const { top } = db
    .query("SELECT min(position) AS top FROM tasks WHERE project_id = ? AND column_key = ?")
    .get(projectId, column) as { top: number | null };

  return (top ?? 0) - 1;
}

export function createTask(
  projectId: number,
  input: { title: string; description: string; column: string; tag: string; dueDate: string },
  assigneeId: number,
) {
  const errors: Record<string, string> = {};
  if (!input.title) errors.title = "Le titre est obligatoire";
  if (!isColumn(input.column)) errors.column = "Colonne inconnue";
  if (!TAGS.includes(input.tag as (typeof TAGS)[number])) errors.tag = "Pôle inconnu";
  if (input.dueDate && !isIsoDate(input.dueDate)) errors.dueDate = "Date invalide";

  if (Object.keys(errors).length > 0) {
    throw new HttpError(422, "Certains champs sont invalides.", errors);
  }

  // A transaction: taking the next number and inserting happen together, so
  // two tasks created at the same moment never get the same number.
  const insert = db.transaction(() => {
    const project = db
      .query("UPDATE projects SET next_task_number = next_task_number + 1 WHERE id = ? RETURNING next_task_number")
      .get(projectId) as { next_task_number: number } | null;

    if (!project) throw new HttpError(404, "Projet introuvable.");

    return db
      .query(
        `INSERT INTO tasks (project_id, number, title, description, column_key, tag, due_date, assignee_id, position)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`,
      )
      .get(
        projectId,
        project.next_task_number - 1,
        input.title,
        input.description || null,
        input.column,
        input.tag,
        input.dueDate || null,
        assigneeId,
        topPosition(projectId, input.column),
      ) as { id: number };
  });

  return findTask(insert().id);
}

/**
 * Moves a card to another column (it arrives at the top) and/or edits it.
 * Only the fields present in `input` change.
 */
export function updateTask(
  id: number,
  input: {
    column?: string;
    title?: string;
    description?: string;
    inReview?: unknown;
    tag?: string;
    /** "" removes the date. */
    dueDate?: string;
    /** null removes the assignee. */
    assigneeId?: unknown;
  },
) {
  const task = findTask(id);

  const errors: Record<string, string> = {};
  if (input.tag !== undefined && !TAGS.includes(input.tag as (typeof TAGS)[number])) {
    errors.tag = "Pôle inconnu";
  }
  if (input.dueDate && !isIsoDate(input.dueDate)) errors.dueDate = "Date invalide";
  if (input.assigneeId !== undefined && input.assigneeId !== null) {
    const exists =
      Number.isInteger(input.assigneeId) &&
      db.query("SELECT id FROM users WHERE id = ?").get(input.assigneeId as number);
    if (!exists) errors.assigneeId = "Membre introuvable";
  }
  if (Object.keys(errors).length > 0) {
    throw new HttpError(422, "Certains champs sont invalides.", errors);
  }

  if (input.tag !== undefined) db.query("UPDATE tasks SET tag = ? WHERE id = ?").run(input.tag, id);
  if (input.dueDate !== undefined) {
    db.query("UPDATE tasks SET due_date = ? WHERE id = ?").run(input.dueDate || null, id);
  }
  if (input.assigneeId !== undefined) {
    db.query("UPDATE tasks SET assignee_id = ? WHERE id = ?").run(input.assigneeId as number | null, id);
  }

  if (input.column !== undefined && input.column !== task.column) {
    if (!isColumn(input.column)) {
      throw new HttpError(422, "Certains champs sont invalides.", { column: "Colonne inconnue" });
    }

    db.query("UPDATE tasks SET column_key = ?, position = ?, in_review = 0 WHERE id = ?").run(
      input.column,
      topPosition(task.projectId, input.column),
      id,
    );
  }

  if (input.title) db.query("UPDATE tasks SET title = ? WHERE id = ?").run(input.title, id);
  if (input.description !== undefined) {
    db.query("UPDATE tasks SET description = ? WHERE id = ?").run(input.description || null, id);
  }
  if (typeof input.inReview === "boolean") {
    db.query("UPDATE tasks SET in_review = ? WHERE id = ?").run(input.inReview ? 1 : 0, id);
  }

  return findTask(id);
}

export function deleteTask(id: number) {
  const task = findTask(id);
  db.query("DELETE FROM tasks WHERE id = ?").run(id);
  return task;
}
