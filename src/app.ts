// APP — the path of every request, from top to bottom:
//   CORS → rate limit → find the route → login check → role check → handler
// Errors thrown anywhere below end up in one place (toErrorResponse).

import { HttpError, json } from "./http/responses";
import { Router, type Context } from "./http/router";
import { corsHeaders, isForbiddenOrigin, rateLimit } from "./middleware";
import { registerAuthRoutes } from "./modules/auth/routes";
import { registerProjectRoutes } from "./modules/projects/routes";
import { registerSystemRoutes, type ServerMetrics } from "./modules/system/routes";
import { registerTaskRoutes } from "./modules/tasks/routes";
import { registerUserRoutes } from "./modules/users/routes";
import { findUser } from "./modules/users/service";
import { getSession } from "./services";

let serverMetrics: ServerMetrics | null = null;

/** Called once by server.ts so that /metrics can read the server's counters. */
export function attachServer(server: ServerMetrics) {
  serverMetrics = server;
}

export const router = new Router();

registerSystemRoutes(router, () => serverMetrics);
registerAuthRoutes(router);
registerProjectRoutes(router);
registerTaskRoutes(router);
registerUserRoutes(router);

export async function handle(req: Request, ip = "unknown"): Promise<Response> {
  const cors = corsHeaders(req);
  let response: Response;

  try {
    response = await route(req, ip);
  } catch (error) {
    response = toErrorResponse(error);
  }

  for (const [name, value] of Object.entries(cors)) response.headers.set(name, value);
  return response;
}

async function route(req: Request, ip: string): Promise<Response> {
  const url = new URL(req.url);

  // The browser asks permission before a cross-origin request ("preflight").
  if (req.method === "OPTIONS") return new Response(null, { status: 204 });

  if (isForbiddenOrigin(req, url)) throw new HttpError(403, "Origine non autorisée.");

  const rate = await rateLimit(ip);
  if (!rate.allowed) {
    return json(
      { error: "Trop de requêtes. Réessayez dans un instant.", retryAfterSeconds: rate.retryAfter },
      429,
      { "Retry-After": String(rate.retryAfter) },
    );
  }

  const { route, params, allowed } = router.match(req.method, url.pathname);

  if (!route) {
    if (allowed.length > 0) {
      return json({ error: "Méthode non autorisée." }, 405, { Allow: allowed.join(", ") });
    }
    throw new HttpError(404, "Route introuvable.");
  }

  // Login check. The user is read again from the database on each request,
  // so a change of role or a removed member takes effect immediately.
  const session = await getSession(req);
  const user = session ? findUser(session.userId) : null;

  if (!route.options.public) {
    if (!session || !user) throw new HttpError(401, "Connexion requise.");

    if (route.options.roles && !route.options.roles.includes(user.role)) {
      throw new HttpError(403, "Votre rôle ne permet pas cette action.");
    }
  }

  // Public routes never read `user`, so the cast is safe for them.
  const context = { req, url, params, ip, user, sessionId: session?.id ?? "" } as Context;
  return route.handler(context);
}

function toErrorResponse(error: unknown) {
  if (error instanceof HttpError) {
    return json({ error: error.message, details: error.details }, error.status);
  }

  // An unexpected bug: log it for us, tell the client as little as possible.
  console.error("[api] unexpected error:", error);
  return json({ error: "Erreur interne du serveur." }, 500);
}
