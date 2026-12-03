// MEMBERS & ACCOUNT — routes of the "Membres & Rôles" and "Paramètres" screens.

import type { Router } from "../../http/router";
import { idParam, json, paginated, pagination, readBody, text } from "../../http/responses";
import {
  changePassword,
  createUser,
  deleteUser,
  listUsers,
  updatePreferences,
  updateProfile,
  updateRole,
} from "./service";

const ADMIN = { roles: ["Admin"] };

export function registerUserRoutes(router: Router) {
  // GET /api/members?page=1&limit=20&search=cam
  router.get("/api/members", ({ url }) => {
    const { page, limit, offset } = pagination(url);
    const search = text(url.searchParams.get("search"));
    const { items, total } = listUsers(search, limit, offset);

    return json(paginated(items, total, page, limit));
  });

  router.post(
    "/api/members",
    async ({ req }) => {
      const body = await readBody(req);
      const member = await createUser({
        name: text(body.name, 80),
        email: text(body.email, 120),
        role: text(body.role) || "Contributeur",
        // Not trimmed like the other fields: spaces can be part of a password.
        password: typeof body.password === "string" && body.password ? body.password : undefined,
      });

      return json({ member }, 201);
    },
    ADMIN,
  );

  router.patch(
    "/api/members/:id",
    async ({ req, params }) => {
      const body = await readBody(req);
      return json({ member: updateRole(idParam(params.id), text(body.role)) });
    },
    ADMIN,
  );

  router.delete(
    "/api/members/:id",
    ({ params, user }) => {
      deleteUser(idParam(params.id), user.id);
      return new Response(null, { status: 204 });
    },
    ADMIN,
  );

  // The logged-in user's own profile and preferences.
  router.patch("/api/account/profile", async ({ req, user }) => {
    const body = await readBody(req);
    const updated = updateProfile(user.id, {
      name: text(body.name, 80),
      email: text(body.email, 120),
    });

    return json({ user: updated });
  });

  router.patch("/api/account/password", async ({ req, user }) => {
    const body = await readBody(req);
    await changePassword(
      user.id,
      typeof body.currentPassword === "string" ? body.currentPassword : "",
      typeof body.newPassword === "string" ? body.newPassword : "",
    );

    return json({ message: "Mot de passe modifié." });
  });

  router.patch("/api/account/preferences", async ({ req, user }) => {
    const body = await readBody(req);
    return json({ user: updatePreferences(user.id, body) });
  });
}
