// API TESTS — run with:  bun test
//
// The tests call `handle()` directly: the same function Bun.serve calls for
// each request, but without opening a port. They use their own temporary
// SQLite file and a separate Redis database, so they never touch your real data.

import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const dbPath = join(tmpdir(), `leaderhub-test-${Date.now()}.sqlite`);

// The configuration is read when src/config is first imported, so these
// values must be set BEFORE the imports below (which is why they are dynamic).
process.env.SQLITE_PATH = dbPath;
// Redis database number 15: separate from the real one (number 0). If Redis
// is not running the API falls back to memory and the tests still pass (slower).
process.env.REDIS_URL = "redis://localhost:6379/15";
process.env.RATE_LIMIT_MAX = "100000";
process.env.LOGIN_RATE_LIMIT_MAX = "1000";
process.env.WEB_ORIGIN = "https://localhost:3001";
process.env.SEED_PASSWORD = "Test!Password1";

const { handle } = await import("../src/app");
const { seedIfEmpty } = await import("../src/database/seed");
const { db } = await import("../src/database/connection");

const BASE = "https://localhost:3000";

/** Sends one request to the API and returns the status and the JSON body. */
async function call(method: string, path: string, options: { body?: unknown; cookie?: string; origin?: string } = {}) {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  if (options.cookie) headers.Cookie = options.cookie;
  if (options.origin) headers.Origin = options.origin;

  const response = await handle(
    new Request(BASE + path, {
      method,
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    }),
    "test-ip",
  );

  const text = await response.text();
  return { status: response.status, headers: response.headers, data: text ? JSON.parse(text) : null };
}

/** Logs in and returns the session cookie ("session_id=…"). */
async function login(email: string, password = "Test!Password1") {
  const response = await call("POST", "/api/auth/login", {
    body: { email, password },
  });
  expect(response.status).toBe(200);
  return response.headers.get("Set-Cookie")!.split(";")[0]!;
}

let admin = "";

beforeAll(async () => {
  await seedIfEmpty();
  admin = await login("camille@atelier-nord.fr");
});

afterAll(() => {
  db.close();
  for (const suffix of ["", "-wal", "-shm"]) rmSync(dbPath + suffix, { force: true });
});

describe("session", () => {
  test("private routes need a login", async () => {
    const response = await call("GET", "/api/projects");
    expect(response.status).toBe(401);
    expect(response.data.error).toBe("Connexion requise.");
  });

  test("a wrong password is refused", async () => {
    const response = await call("POST", "/api/auth/login", {
      body: { email: "camille@atelier-nord.fr", password: "wrong" },
    });
    expect(response.status).toBe(401);
  });

  test("the cookie is HttpOnly and the password hash never leaves the API", async () => {
    const response = await call("POST", "/api/auth/login", {
      body: { email: "camille@atelier-nord.fr", password: "Test!Password1" },
    });
    expect(response.headers.get("Set-Cookie")).toContain("HttpOnly");
    expect(JSON.stringify(response.data)).not.toContain("password");
  });

  test("/api/auth/me returns the logged-in user", async () => {
    const response = await call("GET", "/api/auth/me", { cookie: admin });
    expect(response.status).toBe(200);
    expect(response.data.user).toMatchObject({ name: "Camille Laurent", role: "Admin", isOwner: true });
  });

  test("logout ends the session", async () => {
    const cookie = await login("lucas@atelier-nord.fr");
    expect((await call("POST", "/api/auth/logout", { cookie })).status).toBe(200);
    expect((await call("GET", "/api/auth/me", { cookie })).status).toBe(401);
  });
});

describe("security", () => {
  test("the web app origin gets the CORS headers", async () => {
    const response = await call("OPTIONS", "/api/projects", { origin: "https://localhost:3001" });
    expect(response.status).toBe(204);
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe("https://localhost:3001");
    expect(response.headers.get("Access-Control-Allow-Credentials")).toBe("true");
  });

  test("another site cannot change data with the user's cookie (CSRF)", async () => {
    const response = await call("POST", "/api/projects", {
      cookie: admin,
      origin: "https://evil.example",
      body: { name: "Piège", code: "BAD" },
    });
    expect(response.status).toBe(403);
    expect(response.headers.get("Access-Control-Allow-Origin")).toBeNull();
  });

  test("a contributor cannot invite members", async () => {
    const contributor = await login("thomas@atelier-nord.fr");
    const response = await call("POST", "/api/members", {
      cookie: contributor,
      body: { name: "Zoé Test", email: "zoe@test.fr", role: "Admin" },
    });
    expect(response.status).toBe(403);
  });

  test("unknown routes and wrong methods", async () => {
    expect((await call("GET", "/nope")).status).toBe(404);

    const wrongMethod = await call("DELETE", "/api/auth/login");
    expect(wrongMethod.status).toBe(405);
    expect(wrongMethod.headers.get("Allow")).toContain("POST");
  });
});

describe("projects", () => {
  test("the list is paginated", async () => {
    const response = await call("GET", "/api/projects?limit=3&page=2", { cookie: admin });
    expect(response.status).toBe(200);
    expect(response.data).toMatchObject({ total: 4, page: 2, limit: 3, pages: 2 });
    expect(response.data.items).toHaveLength(1);
  });

  test("search filters on name and code", async () => {
    const response = await call("GET", "/api/projects?search=nord", { cookie: admin });
    expect(response.data.items.map((project: { code: string }) => project.code)).toEqual(["PCN"]);
  });

  test("create, partial update, delete", async () => {
    const created = await call("POST", "/api/projects", {
      cookie: admin,
      body: { name: "Projet de test", code: "tst", status: "Planifié", dueDate: "2027-01-10" },
    });
    expect(created.status).toBe(201);
    expect(created.data.project.code).toBe("TST"); // stored in capitals
    const id = created.data.project.id;

    // PATCH with one field keeps the others.
    const updated = await call("PATCH", `/api/projects/${id}`, { cookie: admin, body: { status: "En revue" } });
    expect(updated.status).toBe(200);
    expect(updated.data.project).toMatchObject({ name: "Projet de test", code: "TST", status: "En revue" });

    expect((await call("DELETE", `/api/projects/${id}`, { cookie: admin })).status).toBe(204);
    expect((await call("GET", `/api/projects/${id}`, { cookie: admin })).status).toBe(404);
  });

  test("invalid fields are explained one by one (422)", async () => {
    const response = await call("POST", "/api/projects", {
      cookie: admin,
      body: { name: "", code: "CAD", dueDate: "demain" },
    });
    expect(response.status).toBe(422);
    expect(Object.keys(response.data.details).sort()).toEqual(["code", "dueDate", "name"]);
  });

  test("dashboard figures", async () => {
    const response = await call("GET", "/api/dashboard/stats", { cookie: admin });
    expect(response.status).toBe(200);
    expect(response.data.activeProjects).toBe(4);
    expect(typeof response.data.tasksInProgress).toBe("number");
  });
});

describe("tasks", () => {
  test("a column is read slice by slice with a cursor, without gaps or repeats", async () => {
    const seen: number[] = [];
    let after: string | null = null;
    let requests = 0;

    do {
      const path: string = `/api/projects/1/tasks?column=done&limit=5${after ? `&after=${after}` : ""}`;
      const response = await call("GET", path, { cookie: admin });
      expect(response.status).toBe(200);
      expect(response.data.total).toBe(12);

      seen.push(...response.data.items.map((task: { id: number }) => task.id));
      after = response.data.nextCursor;
      requests++;
    } while (after && requests < 10);

    expect(requests).toBe(3); // 5 + 5 + 2
    expect(seen).toHaveLength(12);
    expect(new Set(seen).size).toBe(12);
  });

  test("create, move to the top of another column, delete", async () => {
    const created = await call("POST", "/api/projects/1/tasks", {
      cookie: admin,
      body: { title: "Carte de test", column: "todo", tag: "Tech" },
    });
    expect(created.status).toBe(201);
    expect(created.data.task.key).toStartWith("CAD-");
    const id = created.data.task.id;

    const moved = await call("PATCH", `/api/tasks/${id}`, { cookie: admin, body: { column: "doing" } });
    expect(moved.data.task.column).toBe("doing");

    const doing = await call("GET", "/api/projects/1/tasks?column=doing", { cookie: admin });
    expect(doing.data.items[0].id).toBe(id);

    expect((await call("DELETE", `/api/tasks/${id}`, { cookie: admin })).status).toBe(204);
    expect((await call("DELETE", `/api/tasks/${id}`, { cookie: admin })).status).toBe(404);
  });

  test("an unknown column is refused", async () => {
    const response = await call("GET", "/api/projects/1/tasks?column=later", { cookie: admin });
    expect(response.status).toBe(400);
  });
});

describe("members", () => {
  test("invite, change role, remove", async () => {
    const invited = await call("POST", "/api/members", {
      cookie: admin,
      body: { name: "Zoé Test", email: "zoe@test.fr", role: "Contributeur" },
    });
    expect(invited.status).toBe(201);
    expect(invited.data.member).toMatchObject({ initials: "ZT", status: "Invité" });
    const id = invited.data.member.id;

    const changed = await call("PATCH", `/api/members/${id}`, { cookie: admin, body: { role: "Client" } });
    expect(changed.data.member.role).toBe("Client");

    expect((await call("DELETE", `/api/members/${id}`, { cookie: admin })).status).toBe(204);
  });

  test("the owner cannot be removed", async () => {
    const me = await call("GET", "/api/auth/me", { cookie: admin });
    const response = await call("DELETE", `/api/members/${me.data.user.id}`, { cookie: admin });
    expect(response.status).toBeGreaterThanOrEqual(400);
  });

  test("preferences are saved", async () => {
    const response = await call("PATCH", "/api/account/preferences", {
      cookie: admin,
      body: { openLastKanban: true },
    });
    expect(response.data.user.preferences.openLastKanban).toBe(true);
  });
});

describe("card editing and my tasks", () => {
  test("a card can be edited field by field", async () => {
    const created = await call("POST", "/api/projects/1/tasks", {
      cookie: admin,
      body: { title: "À modifier", column: "todo", tag: "Tech" },
    });
    const id = created.data.task.id;

    const edited = await call("PATCH", `/api/tasks/${id}`, {
      cookie: admin,
      body: { title: "Modifiée", tag: "Design", dueDate: "2027-02-01", assigneeId: null, inReview: true },
    });
    expect(edited.status).toBe(200);
    expect(edited.data.task).toMatchObject({
      title: "Modifiée",
      tag: "Design",
      dueDate: "2027-02-01",
      assignee: null,
      inReview: true,
      column: "todo", // not sent, so not changed
    });

    // "" removes the date.
    const cleared = await call("PATCH", `/api/tasks/${id}`, { cookie: admin, body: { dueDate: "" } });
    expect(cleared.data.task.dueDate).toBeNull();

    const invalid = await call("PATCH", `/api/tasks/${id}`, {
      cookie: admin,
      body: { tag: "Inconnu", dueDate: "demain", assigneeId: 999999 },
    });
    expect(invalid.status).toBe(422);
    expect(Object.keys(invalid.data.details).sort()).toEqual(["assigneeId", "dueDate", "tag"]);

    await call("DELETE", `/api/tasks/${id}`, { cookie: admin });
  });

  test("my tasks: only mine, open ones by default, most urgent first", async () => {
    const me = (await call("GET", "/api/auth/me", { cookie: admin })).data.user;

    const open = await call("GET", "/api/tasks/mine?limit=100", { cookie: admin });
    expect(open.status).toBe(200);
    expect(open.data.items.length).toBeGreaterThan(0);
    for (const task of open.data.items) {
      expect(task.assignee.id).toBe(me.id);
      expect(task.column).not.toBe("done");
      expect(typeof task.projectName).toBe("string");
    }

    const dates = open.data.items.map((task: { dueDate: string | null }) => task.dueDate ?? "9999");
    expect(dates).toEqual([...dates].sort());

    const all = await call("GET", "/api/tasks/mine?limit=100&done=1", { cookie: admin });
    expect(all.data.total).toBeGreaterThan(open.data.total);
  });
});

describe("passwords", () => {
  test("an invited member with a temporary password can log in and becomes active", async () => {
    const invited = await call("POST", "/api/members", {
      cookie: admin,
      body: { name: "Nadia Benali", email: "nadia@test.fr", role: "Contributeur", password: "Provisoire!1" },
    });
    expect(invited.status).toBe(201);
    expect(invited.data.member.status).toBe("Invité");
    expect(JSON.stringify(invited.data)).not.toContain("Provisoire");

    const cookie = await login("nadia@test.fr", "Provisoire!1");
    const me = await call("GET", "/api/auth/me", { cookie });
    expect(me.data.user.status).toBe("Actif");

    // She changes her password: the old one stops working, the new one works.
    const wrong = await call("PATCH", "/api/account/password", {
      cookie,
      body: { currentPassword: "pas le bon", newPassword: "Nouveau!Pass2" },
    });
    expect(wrong.status).toBe(422);
    expect(wrong.data.details.currentPassword).toBeDefined();

    const changed = await call("PATCH", "/api/account/password", {
      cookie,
      body: { currentPassword: "Provisoire!1", newPassword: "Nouveau!Pass2" },
    });
    expect(changed.status).toBe(200);

    const oldLogin = await call("POST", "/api/auth/login", {
      body: { email: "nadia@test.fr", password: "Provisoire!1" },
    });
    expect(oldLogin.status).toBe(401);
    await login("nadia@test.fr", "Nouveau!Pass2");

    await call("DELETE", `/api/members/${invited.data.member.id}`, { cookie: admin });
  });

  test("a password that is too short is refused", async () => {
    const invited = await call("POST", "/api/members", {
      cookie: admin,
      body: { name: "Court", email: "court@test.fr", role: "Client", password: "abc" },
    });
    expect(invited.status).toBe(422);

    const changed = await call("PATCH", "/api/account/password", {
      cookie: admin,
      body: { currentPassword: "Test!Password1", newPassword: "abc" },
    });
    expect(changed.status).toBe(422);
  });

  test("a member invited without a password cannot log in", async () => {
    const response = await call("POST", "/api/auth/login", {
      body: { email: "a.renaud@nord-conseil.fr", password: "Test!Password1" },
    });
    expect(response.status).toBe(401);
  });
});
