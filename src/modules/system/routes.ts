// SYSTEM — routes that are not part of the business API: status, metrics,
// the API tester page, the quiz, and the Redis queue demo.

import type { Router } from "../../http/router";
import { HttpError, json, readBody, text } from "../../http/responses";
import { enqueue, queueStatus } from "../../services";

const PUBLIC = { public: true };

/** The few values of the Bun server that /metrics shows. */
export type ServerMetrics = { pendingRequests: number; pendingWebSockets: number };

export function registerSystemRoutes(router: Router, metrics: () => ServerMetrics | null) {
  router.get(
    "/",
    () => json({ message: "Welcome to LeaderHub API!", status: "running" }),
    PUBLIC,
  );

  router.get(
    "/metrics",
    () => {
      const server = metrics();
      return json({
        pendingRequests: server?.pendingRequests ?? 0,
        pendingWebSockets: server?.pendingWebSockets ?? 0,
        uptimeSeconds: Math.round(process.uptime()),
        memoryMb: Math.round(process.memoryUsage().rss / 1024 / 1024),
      });
    },
    PUBLIC,
  );

  // Development pages (the API tester and the learning quiz).
  router.get("/dashboard", () => new Response(Bun.file("./src/dashboard/index.html")), PUBLIC);
  router.get("/quiz", () => new Response(Bun.file("./src/dashboard/quiz.html")), PUBLIC);

  // Redis queue: POST adds a job, GET shows what is waiting and done.
  router.get("/jobs", async () => json(await queueStatus()));

  router.post("/jobs", async ({ req }) => {
    const body = await readBody(req);
    const type = text(body.type, 40);
    if (!type) throw new HttpError(422, "Certains champs sont invalides.", { type: "Type obligatoire" });

    // 202 Accepted: the job is recorded, the work happens later in the worker.
    return json({ message: "Job queued", job: await enqueue(type, body.payload ?? null) }, 202);
  });

  // Cookie lesson, kept as it was.
  router.get(
    "/cookies",
    () =>
      json({ message: "Cookie created" }, 200, {
        "Set-Cookie": "leader_session=active; Path=/; HttpOnly; SameSite=Lax",
      }),
    PUBLIC,
  );

  router.get(
    "/cookies/read",
    ({ req }) => {
      const cookies = req.headers.get("Cookie");
      if (!cookies) throw new HttpError(401, "No cookies received");
      return json({ message: "Cookies received", cookies });
    },
    PUBLIC,
  );
}
