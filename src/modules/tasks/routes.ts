// TASKS — routes of the "Vue projet Kanban" screen.

import type { Router } from "../../http/router";
import { HttpError, idParam, json, paginated, pagination, readBody, text } from "../../http/responses";
import { invalidate } from "../../services";
import { STATS_CACHE_KEY } from "../projects/routes";
import { findProject } from "../projects/service";
import { createTask, deleteTask, isColumn, listMyTasks, listTasks, updateTask } from "./service";

const EDITORS = { roles: ["Admin", "Chef de projet", "Contributeur"] };

export function registerTaskRoutes(router: Router) {
  // One column of the board, slice by slice. The answer gives `nextCursor`,
  // to send back as `after` for the following slice (null = end of column):
  // GET /api/projects/3/tasks?column=todo&limit=20&after=4:57
  router.get("/api/projects/:id/tasks", ({ params, url }) => {
    const projectId = idParam(params.id);
    const column = url.searchParams.get("column") ?? "todo";
    if (!isColumn(column)) throw new HttpError(400, "Colonne inconnue.");

    findProject(projectId); // 404 when the project does not exist

    const { limit } = pagination(url);
    return json(listTasks(projectId, column, limit, url.searchParams.get("after")));
  });

  // "Mes tâches": GET /api/tasks/mine?page=1&limit=20&done=1
  router.get("/api/tasks/mine", ({ url, user }) => {
    const { page, limit, offset } = pagination(url);
    const includeDone = url.searchParams.get("done") === "1";
    const { items, total } = listMyTasks(user.id, includeDone, limit, offset);

    return json(paginated(items, total, page, limit));
  });

  router.post(
    "/api/projects/:id/tasks",
    async ({ req, params, user }) => {
      const body = await readBody(req);
      const task = createTask(
        idParam(params.id),
        {
          title: text(body.title, 120),
          description: text(body.description, 300),
          column: text(body.column) || "todo",
          tag: text(body.tag) || "Produit",
          dueDate: text(body.dueDate, 10),
        },
        user.id,
      );

      await invalidate(STATS_CACHE_KEY);
      return json({ task }, 201);
    },
    EDITORS,
  );

  router.patch(
    "/api/tasks/:id",
    async ({ req, params }) => {
      const body = await readBody(req);
      const task = updateTask(idParam(params.id), {
        column: body.column === undefined ? undefined : text(body.column),
        title: text(body.title, 120) || undefined,
        description: body.description === undefined ? undefined : text(body.description, 300),
        inReview: body.inReview,
        tag: body.tag === undefined ? undefined : text(body.tag),
        dueDate: body.dueDate === undefined ? undefined : text(body.dueDate, 10),
        assigneeId: body.assigneeId,
      });

      await invalidate(STATS_CACHE_KEY);
      return json({ task });
    },
    EDITORS,
  );

  router.delete(
    "/api/tasks/:id",
    async ({ params }) => {
      deleteTask(idParam(params.id));
      await invalidate(STATS_CACHE_KEY);
      return new Response(null, { status: 204 });
    },
    EDITORS,
  );
}
