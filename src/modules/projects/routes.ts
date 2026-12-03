// PROJECTS — routes of the "Tableau de bord" and "Gestion des projets" screens.

import { config } from "../../config";
import type { Router } from "../../http/router";
import { idParam, json, paginated, pagination, readBody, text } from "../../http/responses";
import { cached, invalidate } from "../../services";
import {
  createProject,
  dashboardStats,
  deleteProject,
  findProject,
  listProjects,
  updateProject,
  type ProjectInput,
} from "./service";

export const STATS_CACHE_KEY = "cache:dashboard-stats";

// Clients can look at the projects but not change them.
const EDITORS = { roles: ["Admin", "Chef de projet", "Contributeur"] };

function projectInput(body: Record<string, unknown>): ProjectInput {
  return {
    name: text(body.name, 80),
    code: text(body.code, 4).toUpperCase(),
    description: text(body.description, 300),
    status: text(body.status) || "Planifié",
    dueDate: text(body.dueDate, 10),
  };
}

export function registerProjectRoutes(router: Router) {
  // The figures are read from Redis when possible (header X-Cache: HIT/MISS).
  router.get("/api/dashboard/stats", async () => {
    const stats = await cached(STATS_CACHE_KEY, config.cacheSeconds, dashboardStats);
    return json(stats.data, 200, { "X-Cache": stats.cache });
  });

  // GET /api/projects?page=1&limit=20&search=nord
  router.get("/api/projects", ({ url }) => {
    const { page, limit, offset } = pagination(url);
    const search = text(url.searchParams.get("search"));
    const { items, total } = listProjects(search, limit, offset);

    return json(paginated(items, total, page, limit));
  });

  router.get("/api/projects/:id", ({ params }) => json({ project: findProject(idParam(params.id)) }));

  router.post(
    "/api/projects",
    async ({ req, user }) => {
      const project = createProject(projectInput(await readBody(req)), user.id);
      await invalidate(STATS_CACHE_KEY);
      return json({ project }, 201);
    },
    EDITORS,
  );

  router.patch(
    "/api/projects/:id",
    async ({ req, params }) => {
      // PATCH = partial update: fields missing from the body keep their value.
      const id = idParam(params.id);
      const current = findProject(id);
      const body = await readBody(req);
      const project = updateProject(id, projectInput({ ...current, ...body }));
      return json({ project });
    },
    EDITORS,
  );

  router.delete(
    "/api/projects/:id",
    async ({ params }) => {
      deleteProject(idParam(params.id));
      await invalidate(STATS_CACHE_KEY);
      return new Response(null, { status: 204 });
    },
    EDITORS,
  );
}
