// AUTH — login, logout and "who am I" for the "Connexion" screen.

import { config } from "../../config";
import type { Router } from "../../http/router";
import { HttpError, json, readBody, text } from "../../http/responses";
import { rateLimit } from "../../middleware";
import { createSession, deleteSession, sessionCookie } from "../../services";
import { findUserForLogin, markActive } from "../users/service";

// Checked when the e-mail is unknown, so that the answer takes as long as for
// a wrong password: timing does not reveal which e-mails exist.
const dummyHash = await Bun.password.hash("no-such-user");

export function registerAuthRoutes(router: Router) {
  router.post(
    "/api/auth/login",
    async ({ req, ip }) => {
      // Stricter limit than the rest of the API, against password guessing.
      const rate = await rateLimit(`login:${ip}`, config.loginRateLimitMax);
      if (!rate.allowed) {
        return json(
          { error: `Trop de tentatives. Réessayez dans ${rate.retryAfter} secondes.` },
          429,
          { "Retry-After": String(rate.retryAfter) },
        );
      }

      const body = await readBody(req);
      const email = text(body.email, 120);
      const password = typeof body.password === "string" ? body.password : "";

      if (!email || !password) {
        throw new HttpError(422, "Veuillez renseigner votre adresse e-mail et votre mot de passe.");
      }

      const found = findUserForLogin(email);
      const valid = await Bun.password.verify(password, found?.passwordHash ?? dummyHash);

      // Same message for an unknown e-mail and a wrong password.
      if (!found?.passwordHash || !valid) {
        throw new HttpError(401, "Adresse e-mail ou mot de passe incorrect.");
      }

      const sessionId = await createSession(found.user.id);
      const user = markActive(found.user.id); // "Invité" becomes "Actif" on first login
      return json({ user }, 200, { "Set-Cookie": sessionCookie(sessionId) });
    },
    { public: true },
  );

  router.get("/api/auth/me", ({ user }) => json({ user }));

  router.post("/api/auth/logout", async ({ sessionId }) => {
    await deleteSession(sessionId);
    return json({ message: "Session fermée." }, 200, { "Set-Cookie": sessionCookie("") });
  });
}
