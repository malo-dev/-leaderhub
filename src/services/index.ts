import { config } from "../config";
import { redis } from "../database/redis";

// ---------------------------------------------------------------------------
// CACHE — keep the result of a slow read in Redis for a few seconds.
// Redis key:  cache:<name>  →  JSON text, deleted automatically after the TTL.
// ---------------------------------------------------------------------------

export async function cached<T>(
  key: string,
  ttlSeconds: number,
  load: () => T,
): Promise<{ data: T; cache: "HIT" | "MISS" }> {
  try {
    const hit = await redis.get(key);
    if (hit !== null) return { data: JSON.parse(hit) as T, cache: "HIT" };

    const data = load();
    await redis.set(key, JSON.stringify(data), "EX", ttlSeconds);
    return { data, cache: "MISS" };
  } catch {
    // Redis is unreachable: read from the real source.
    return { data: load(), cache: "MISS" };
  }
}

/** Call after a write, so the next read does not return an outdated value. */
export async function invalidate(...keys: string[]) {
  try {
    await redis.del(...keys);
  } catch {
    // Nothing to do: the entries expire by themselves.
  }
}

// ---------------------------------------------------------------------------
// SESSIONS — the cookie only holds a random id; Redis maps it to a user id.
// Redis key:  session:<id>  →  user id, deleted after SESSION_SECONDS.
// If Redis is stopped, sessions fall back to the memory of this process
// (they are then lost on restart), so that login keeps working.
// ---------------------------------------------------------------------------

export const SESSION_COOKIE = "session_id";
export const SESSION_SECONDS = config.sessionSeconds; // from .env

const memorySessions = new Map<string, { userId: number; expiresAt: number }>();

export async function createSession(userId: number) {
  const id = crypto.randomUUID();

  try {
    await redis.set(`session:${id}`, String(userId), "EX", SESSION_SECONDS);
  } catch {
    memorySessions.set(id, { userId, expiresAt: Date.now() + SESSION_SECONDS * 1000 });
  }

  return id;
}

/** Reads the session cookie and returns { id, userId }, or null. */
export async function getSession(req: Request) {
  const cookies = new Bun.CookieMap(req.headers.get("Cookie") ?? "");
  const id = cookies.get(SESSION_COOKIE);
  if (!id) return null;

  try {
    const value = await redis.get(`session:${id}`);
    if (value !== null) return { id, userId: Number(value) };
  } catch {
    // Redis is unreachable: look in memory below.
  }

  const local = memorySessions.get(id);
  if (local && local.expiresAt > Date.now()) return { id, userId: local.userId };

  memorySessions.delete(id);
  return null;
}

export async function deleteSession(id: string) {
  memorySessions.delete(id);

  try {
    await redis.del(`session:${id}`);
  } catch {
    // Already gone from memory; the Redis entry expires by itself.
  }
}

/** The Set-Cookie value that stores (or, with an empty id, removes) the session. */
export function sessionCookie(id: string) {
  const maxAge = id ? SESSION_SECONDS : 0;
  return `${SESSION_COOKIE}=${id}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}

// ---------------------------------------------------------------------------
// QUEUE — the API adds jobs to a list and answers at once;
// the worker (src/workers/index.ts) takes them one by one in the background.
// Redis keys:  queue:jobs (waiting)   queue:done (the last 10 finished)
// ---------------------------------------------------------------------------

export async function enqueue(type: string, payload: unknown) {
  const job = {
    id: crypto.randomUUID(),
    type,
    payload,
    queuedAt: new Date().toISOString(),
  };

  await redis.lpush("queue:jobs", JSON.stringify(job));
  return job;
}

export async function queueStatus() {
  const done = await redis.lrange("queue:done", 0, 9);

  return {
    waiting: await redis.llen("queue:jobs"),
    done: done.map((item) => JSON.parse(item) as unknown),
  };
}
