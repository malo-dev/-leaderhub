import { Database } from "bun:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { config } from "../config";

// The folder of the file may not exist yet (first start on a new machine).
mkdirSync(dirname(config.sqlitePath), { recursive: true });

// All the data lives in this single file. It is created on first start.
export const db = new Database(config.sqlitePath, { create: true });

db.run("PRAGMA journal_mode = WAL"); // readers do not block the writer
db.run("PRAGMA foreign_keys = ON"); //  deleting a project deletes its tasks

// SCHEMA — tables are created once; IF NOT EXISTS keeps the data on restart.

db.run(`
  CREATE TABLE IF NOT EXISTS users (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    name       TEXT NOT NULL,
    email      TEXT NOT NULL,
    role       TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )
`);

db.run(`
  CREATE TABLE IF NOT EXISTS projects (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT NOT NULL,
    description TEXT,
    created_at  TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )
`);

// Columns added after the first version of the tables. SQLite has no
// "ADD COLUMN IF NOT EXISTS", so we look at the table first.
function addColumn(table: string, column: string, definition: string) {
  const columns = db.query(`PRAGMA table_info(${table})`).all() as { name: string }[];
  if (!columns.some((c) => c.name === column)) {
    db.run(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

addColumn("users", "password_hash", "TEXT"); // null = invited, cannot log in yet
addColumn("users", "status", "TEXT NOT NULL DEFAULT 'Invité'");
addColumn("users", "is_owner", "INTEGER NOT NULL DEFAULT 0");
addColumn("users", "weekly_digest", "INTEGER NOT NULL DEFAULT 1");
addColumn("users", "open_last_kanban", "INTEGER NOT NULL DEFAULT 0");

addColumn("projects", "code", "TEXT");
addColumn("projects", "due_date", "TEXT"); // "2026-12-14"
addColumn("projects", "status", "TEXT NOT NULL DEFAULT 'Planifié'");
addColumn("projects", "next_task_number", "INTEGER NOT NULL DEFAULT 1");

db.run("UPDATE projects SET code = upper(substr(name, 1, 3)) WHERE code IS NULL");

db.run(`
  CREATE TABLE IF NOT EXISTS project_members (
    project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    PRIMARY KEY (project_id, user_id)
  )
`);

db.run(`
  CREATE TABLE IF NOT EXISTS tasks (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id  INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    number      INTEGER NOT NULL,              -- the 14 of "CAD-14"
    title       TEXT NOT NULL,
    description TEXT,
    column_key  TEXT NOT NULL DEFAULT 'todo',  -- todo | doing | done
    tag         TEXT NOT NULL DEFAULT 'Produit',
    in_review   INTEGER NOT NULL DEFAULT 0,
    due_date    TEXT,
    assignee_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    position    REAL NOT NULL DEFAULT 0,       -- order inside the column
    created_at  TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )
`);

// Indexes: they keep the paginated lists fast when the tables grow.
db.run("CREATE INDEX IF NOT EXISTS idx_tasks_board ON tasks (project_id, column_key, position)");
db.run("CREATE INDEX IF NOT EXISTS idx_projects_due ON projects (due_date)");
db.run("CREATE INDEX IF NOT EXISTS idx_users_email ON users (email)");
