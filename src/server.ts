import { attachServer, handle } from "./app";
import { config } from "./config";

// HTTPS only when the certificate files are there (your machine).
// Online there are none: the host receives HTTPS itself and passes plain
// HTTP to the API, so the API must be able to start without them.
const key = Bun.file(config.tlsKeyPath);
const cert = Bun.file(config.tlsCertPath);
const hasCertificate = (await key.exists()) && (await cert.exists());

// The server. All the logic is in app.ts; this file only starts it.
const server = Bun.serve({
  port: config.port,
  tls: hasCertificate ? { key, cert } : undefined,
  fetch(req, server) {
    // Behind a proxy, the first address of X-Forwarded-For is the visitor's.
    const forwarded = config.trustProxy ? req.headers.get("X-Forwarded-For")?.split(",")[0]?.trim() : undefined;
    return handle(req, forwarded || server.requestIP(req)?.address || "unknown");
  },
});

attachServer(server);

export default server;
