// CONFIGURATION — the only file that reads environment variables.
// Bun loads the .env file by itself at startup and puts its lines in Bun.env.
// Every value has a default after "||", used when the variable is missing.

export const config = {
  appName: "LeaderHub API",
  port: Number(Bun.env.PORT || 3000),
  environment: Bun.env.NODE_ENV || "development",

  // HTTPS certificate files
  tlsKeyPath: Bun.env.TLS_KEY_PATH || "./certs/server-key.pem",
  tlsCertPath: Bun.env.TLS_CERT_PATH || "./certs/server-cert.pem",

  // Online, the host (Render) puts a proxy in front of the API: the real
  // visitor address is then in the X-Forwarded-For header. Only set
  // TRUST_PROXY=1 there, never on your own machine.
  trustProxy: Bun.env.TRUST_PROXY === "1",

  // The web application (Next.js) allowed to call this API from a browser
  webOrigin: Bun.env.WEB_ORIGIN || "https://localhost:3001",

  // Databases
  sqlitePath: Bun.env.SQLITE_PATH || "./src/storage/leaderhub.sqlite",
  redisUrl: Bun.env.REDIS_URL || "redis://localhost:6379",

  // Redis features
  rateLimitMax: Number(Bun.env.RATE_LIMIT_MAX || 300),
  rateLimitWindowSeconds: Number(Bun.env.RATE_LIMIT_WINDOW_SECONDS || 60),
  loginRateLimitMax: Number(Bun.env.LOGIN_RATE_LIMIT_MAX || 10),
  cacheSeconds: Number(Bun.env.CACHE_SECONDS || 30),
  sessionSeconds: Number(Bun.env.SESSION_SECONDS || 3600),

  // Password of the demo accounts created on first start (see database/seed.ts)
  seedPassword: Bun.env.SEED_PASSWORD || "Cadence!2026",
};
