// PROJECTS — database access for projects and the dashboard figures.

import { db } from "../../database/connection";
import { HttpError, likePattern } from "../../http/responses";
import { initials } from "../users/service";

export const PROJECT_STATUSES = ["Dans les temps", "En revue", "Planifié"] as const;

type ProjectRow = {
  id: number;
  name: string;
  description: string | null;
  code: string;
  due_date: string | null;
  status: string;
  created_at: string;
  tasks_total: number;
  tasks_done: number;
};

// One query gives the project and its task counts (no query per project).
const SELECT_PROJECT = `
  SELECT p.*,
    (SELECT count(*) FROM tasks t WHERE t.project_id = p.id) AS tasks_total,
    (SELECT count(*) FROM tasks t WHERE t.project_id = p.id AND t.column_key = 'done') AS tasks_done
  FROM projects p
`;

function membersOf(projectIds: number[]) {
  const byProject = new Map<number, { id: number; name: string; initials: string }[]>();
  if (projectIds.length === 0) return byProject;

  const rows = db
    .query(
      `SELECT pm.project_id, u.id, u.name
       FROM project_members pm JOIN users u ON u.id = pm.user_id
       WHERE pm.project_id IN (${projectIds.map(() => "?").join(",")})
       ORDER BY u.id`,
    )
    .all(...projectIds) as { project_id: number; id: number; name: string }[];

  for (const row of rows) {
    const list = byProject.get(row.project_id) ?? [];
    list.push({ id: row.id, name: row.name, initials: initials(row.name) });
    byProject.set(row.project_id, list);
  }

  return byProject;
}

function toProjects(rows: ProjectRow[]) {
  const members = membersOf(rows.map((row) => row.id));

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    code: row.code,
    description: row.description ?? "",
    status: row.status,
    dueDate: row.due_date,
    tasksTotal: row.tasks_total,
    tasksDone: row.tasks_done,
    members: members.get(row.id) ?? [],
  }));
}

export function listProjects(search: string, limit: number, offset: number) {
  const pattern = likePattern(search);
  const where = `WHERE p.name LIKE ?1 ESCAPE '\\' OR p.code LIKE ?1 ESCAPE '\\'
                    OR p.description LIKE ?1 ESCAPE '\\'`;

  const rows = db
    .query(`${SELECT_PROJECT} ${where} ORDER BY p.due_date IS NULL, p.due_date, p.id LIMIT ?2 OFFSET ?3`)
    .all(pattern, limit, offset) as ProjectRow[];

  const { total } = db
    .query(`SELECT count(*) AS total FROM projects p ${where}`)
    .get(pattern) as { total: number };

  return { items: toProjects(rows), total };
}

export function findProject(id: number) {
  const row = db.query(`${SELECT_PROJECT} WHERE p.id = ?`).get(id) as ProjectRow | null;
  if (!row) throw new HttpError(404, "Projet introuvable.");

  const counts = db
    .query("SELECT column_key, count(*) AS n FROM tasks WHERE project_id = ? GROUP BY column_key")
    .all(id) as { column_key: string; n: number }[];

  const columns = { todo: 0, doing: 0, done: 0 };
  for (const { column_key, n } of counts) {
    if (column_key in columns) columns[column_key as keyof typeof columns] = n;
  }

  return { ...toProjects([row])[0]!, columns };
}

export type ProjectInput = {
  name: string;
  code: string;
  description: string;
  status: string;
  dueDate: string;
};

function validate(input: ProjectInput, exceptId = 0) {
  const errors: Record<string, string> = {};

  if (!input.name) errors.name = "Le nom du projet est obligatoire";
  if (!/^[A-Z0-9]{2,4}$/.test(input.code)) errors.code = "2 à 4 lettres ou chiffres";
  if (!PROJECT_STATUSES.includes(input.status as (typeof PROJECT_STATUSES)[number])) {
    errors.status = "Statut inconnu";
  }
  if (input.dueDate && !isIsoDate(input.dueDate)) errors.dueDate = "Date invalide";

  if (!errors.code) {
    const taken = db
      .query("SELECT id FROM projects WHERE code = ? AND id <> ?")
      .get(input.code, exceptId);
    if (taken) errors.code = "Ce code est déjà utilisé";
  }

  if (Object.keys(errors).length > 0) {
    throw new HttpError(422, "Certains champs sont invalides.", errors);
  }
}

export function isIsoDate(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
}

export function createProject(input: ProjectInput, ownerId: number) {
  validate(input);

  const { id } = db
    .query(
      `INSERT INTO projects (name, code, description, status, due_date)
       VALUES (?, ?, ?, ?, ?) RETURNING id`,
    )
    .get(input.name, input.code, input.description, input.status, input.dueDate || null) as {
    id: number;
  };

  // The creator is the first member of the project.
  db.query("INSERT INTO project_members (project_id, user_id) VALUES (?, ?)").run(id, ownerId);

  return findProject(id);
}

export function updateProject(id: number, input: ProjectInput) {
  findProject(id); // 404 when it does not exist
  validate(input, id);

  db.query(
    "UPDATE projects SET name = ?, code = ?, description = ?, status = ?, due_date = ? WHERE id = ?",
  ).run(input.name, input.code, input.description, input.status, input.dueDate || null, id);

  return findProject(id);
}

export function deleteProject(id: number) {
  findProject(id);
  db.query("DELETE FROM projects WHERE id = ?").run(id); // tasks go with it (CASCADE)
}

/** The three figures at the top of the dashboard. */
export function dashboardStats() {
  // Monday to Sunday of the current week, as "YYYY-MM-DD".
  const today = new Date();
  const monday = new Date(today);
  monday.setDate(today.getDate() - ((today.getDay() + 6) % 7));
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);

  const iso = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

  return db
    .query(
      `SELECT
        (SELECT count(*) FROM projects) AS activeProjects,
        (SELECT count(*) FROM tasks WHERE column_key = 'doing') AS tasksInProgress,
        (SELECT count(*) FROM tasks WHERE column_key <> 'done' AND due_date BETWEEN ?1 AND ?2)
          AS dueThisWeek`,
    )
    .get(iso(monday), iso(sunday)) as {
    activeProjects: number;
    tasksInProgress: number;
    dueThisWeek: number;
  };
}
