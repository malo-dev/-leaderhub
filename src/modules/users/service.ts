// USERS — database access for members of the workspace.
// Rule: password_hash never leaves this file; routes only see `SessionUser`.

import { db } from "../../database/connection";
import { HttpError, likePattern } from "../../http/responses";

export const ROLES = ["Admin", "Chef de projet", "Contributeur", "Client"] as const;

type UserRow = {
  id: number;
  name: string;
  email: string;
  role: string | null;
  status: string;
  is_owner: number;
  weekly_digest: number;
  open_last_kanban: number;
  password_hash: string | null;
  created_at: string;
};

export type SessionUser = ReturnType<typeof toUser>;

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function toUser(row: UserRow) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    initials: initials(row.name),
    role: row.role ?? "Contributeur",
    status: row.status,
    isOwner: row.is_owner === 1,
    preferences: {
      weeklyDigest: row.weekly_digest === 1,
      openLastKanban: row.open_last_kanban === 1,
    },
  };
}

export function findUser(id: number) {
  const row = db.query("SELECT * FROM users WHERE id = ?").get(id) as UserRow | null;
  return row ? toUser(row) : null;
}

/** For login only: returns the user together with the stored password hash. */
export function findUserForLogin(email: string) {
  const row = db
    .query("SELECT * FROM users WHERE lower(email) = lower(?) ORDER BY password_hash IS NULL, id")
    .get(email) as UserRow | null;

  return row ? { user: toUser(row), passwordHash: row.password_hash } : null;
}

export function listUsers(search: string, limit: number, offset: number) {
  const pattern = likePattern(search);
  const where = "WHERE name LIKE ?1 ESCAPE '\\' OR email LIKE ?1 ESCAPE '\\'";

  const rows = db
    .query(`SELECT * FROM users ${where} ORDER BY is_owner DESC, id LIMIT ?2 OFFSET ?3`)
    .all(pattern, limit, offset) as UserRow[];

  const { total } = db.query(`SELECT count(*) AS total FROM users ${where}`).get(pattern) as {
    total: number;
  };

  return { items: rows.map(toUser), total };
}

function assertEmailFree(email: string, exceptId = 0) {
  const taken = db
    .query("SELECT id FROM users WHERE lower(email) = lower(?) AND id <> ?")
    .get(email, exceptId);

  if (taken) {
    throw new HttpError(409, "Cette adresse e-mail est déjà utilisée.", {
      email: "Adresse déjà utilisée",
    });
  }
}

export function validateIdentity(name: string, email: string) {
  const errors: Record<string, string> = {};
  if (!name) errors.name = "Le nom est obligatoire";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = "Adresse e-mail invalide";

  if (Object.keys(errors).length > 0) {
    throw new HttpError(422, "Certains champs sont invalides.", errors);
  }
}

const MIN_PASSWORD_LENGTH = 8;

function validatePassword(password: string, field: string) {
  if (password.length < MIN_PASSWORD_LENGTH || password.length > 200) {
    throw new HttpError(422, "Certains champs sont invalides.", {
      [field]: `${MIN_PASSWORD_LENGTH} caractères au minimum`,
    });
  }
}

/**
 * Invites a member. The status is "Invité" until the first login.
 * With a temporary password the member can log in; without one, the member
 * only appears in the list.
 */
export async function createUser(input: { name: string; email: string; role: string; password?: string }) {
  validateIdentity(input.name, input.email);
  if (input.password) validatePassword(input.password, "password");

  if (!ROLES.includes(input.role as (typeof ROLES)[number])) {
    throw new HttpError(422, "Certains champs sont invalides.", { role: "Rôle inconnu" });
  }

  assertEmailFree(input.email);

  // Bun.password.hash turns the password into a hash that cannot be reversed.
  const passwordHash = input.password ? await Bun.password.hash(input.password) : null;

  const row = db
    .query(
      "INSERT INTO users (name, email, role, status, password_hash) VALUES (?, ?, ?, 'Invité', ?) RETURNING *",
    )
    .get(input.name, input.email, input.role, passwordHash) as UserRow;

  return toUser(row);
}

/** Called after a successful login: an invited member becomes active. */
export function markActive(id: number) {
  db.query("UPDATE users SET status = 'Actif' WHERE id = ? AND status = 'Invité'").run(id);
  return findUser(id)!;
}

/** Changes the user's own password; the current one must be given. */
export async function changePassword(id: number, currentPassword: string, newPassword: string) {
  validatePassword(newPassword, "newPassword");

  const row = db.query("SELECT password_hash FROM users WHERE id = ?").get(id) as {
    password_hash: string | null;
  } | null;

  const valid = row?.password_hash ? await Bun.password.verify(currentPassword, row.password_hash) : false;
  if (!valid) {
    throw new HttpError(422, "Certains champs sont invalides.", {
      currentPassword: "Mot de passe actuel incorrect",
    });
  }

  db.query("UPDATE users SET password_hash = ? WHERE id = ?").run(await Bun.password.hash(newPassword), id);
}

export function updateRole(id: number, role: string) {
  if (!ROLES.includes(role as (typeof ROLES)[number])) {
    throw new HttpError(422, "Certains champs sont invalides.", { role: "Rôle inconnu" });
  }

  const target = findUser(id);
  if (!target) throw new HttpError(404, "Membre introuvable.");
  if (target.isOwner) throw new HttpError(403, "Le rôle du propriétaire ne peut pas être modifié.");

  db.query("UPDATE users SET role = ? WHERE id = ?").run(role, id);
  return findUser(id)!;
}

export function deleteUser(id: number, actingUserId: number) {
  const target = findUser(id);
  if (!target) throw new HttpError(404, "Membre introuvable.");
  if (target.isOwner) throw new HttpError(403, "Le propriétaire de l'espace ne peut pas être retiré.");
  if (target.id === actingUserId) throw new HttpError(403, "Vous ne pouvez pas vous retirer vous-même.");

  db.query("DELETE FROM users WHERE id = ?").run(id);
}

export function updateProfile(id: number, input: { name: string; email: string }) {
  validateIdentity(input.name, input.email);
  assertEmailFree(input.email, id);

  db.query("UPDATE users SET name = ?, email = ? WHERE id = ?").run(input.name, input.email, id);
  return findUser(id)!;
}

export function updatePreferences(
  id: number,
  input: { weeklyDigest?: unknown; openLastKanban?: unknown },
) {
  if (typeof input.weeklyDigest === "boolean") {
    db.query("UPDATE users SET weekly_digest = ? WHERE id = ?").run(input.weeklyDigest ? 1 : 0, id);
  }
  if (typeof input.openLastKanban === "boolean") {
    db.query("UPDATE users SET open_last_kanban = ? WHERE id = ?").run(
      input.openLastKanban ? 1 : 0,
      id,
    );
  }

  return findUser(id)!;
}
