import { config } from "../config";
import { redis } from "../database/redis";

// ---------------------------------------------------------------------------
// RATE LIMITING — at most `limit` requests per window for each key (an IP).
// Redis key:  rate:<key>  →  a counter that deletes itself after the window.
// The limits come from .env (RATE_LIMIT_MAX, LOGIN_RATE_LIMIT_MAX...).
// ---------------------------------------------------------------------------

export async function rateLimit(key: string, limit = config.rateLimitMax) {
  const redisKey = `rate:${key}`;

  try {
    const count = await redis.incr(redisKey);

    // First request of the window: start the countdown.
    if (count === 1) await redis.expire(redisKey, config.rateLimitWindowSeconds);

    return {
      allowed: count <= limit,
      limit,
      remaining: Math.max(0, limit - count),
      retryAfter: await redis.ttl(redisKey),
    };
  } catch {
    // Redis is unreachable: let the request through rather than block the API.
    return { allowed: true, limit, remaining: limit, retryAfter: 0 };
  }
}

// ---------------------------------------------------------------------------
// CORS — the browser only lets the web app (another origin: another port)
// read our answers if we say so with these headers. Only WEB_ORIGIN is
// allowed, and "credentials" lets it send the session cookie.
// ---------------------------------------------------------------------------

export function corsHeaders(req: Request): Record<string, string> {
  if (req.headers.get("Origin") !== config.webOrigin) return {};

  return {
    "Access-Control-Allow-Origin": config.webOrigin,
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Expose-Headers": "X-Cache, Retry-After",
    "Access-Control-Max-Age": "600",
    Vary: "Origin",
  };
}

/**
 * CSRF protection: a request that changes data and comes from a browser page
 * (it has an Origin header) must come from the web app or from the API itself.
 */
export function isForbiddenOrigin(req: Request, url: URL) {
  if (req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS") return false;

  const origin = req.headers.get("Origin");
  return origin !== null && origin !== config.webOrigin && origin !== url.origin;
}
