import { RedisClient } from "bun";
import { config } from "../config";

// One shared connection to Redis (Memurai on Windows), on its default port.
// Unlike SQLite, Redis keeps data in memory: it is fast, and made for
// short-lived data (counters, cache, sessions, queues).
export const redis = new RedisClient(
  config.redisUrl,
  {
    // If Redis is stopped, fail quickly instead of making requests wait.
    connectionTimeout: 1000,
    enableOfflineQueue: false,
  },
);

// Connect at startup. If Redis is not running, the API still starts:
// cache and rate limiting are skipped, sessions and jobs answer with an error.
await redis.connect().catch(() => {
  console.warn("Redis is not running: start it, then restart the API.");
});
