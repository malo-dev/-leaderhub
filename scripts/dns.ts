// DNS — turn a host name (bun.com) into IP addresses.
// Run this file with:  bun scripts/dns.ts

import { dns } from "bun";
import { promises as nodeDns } from "node:dns";

// 1. Bun.dns.lookup: ask the system which addresses a name points to.
//    family 4 = IPv4, family 6 = IPv6.
const local = await dns.lookup("localhost");
console.log("localhost :", local.map((a) => `${a.address} (IPv${a.family})`).join(", "));

const bun = await dns.lookup("bun.com", { family: 4 });
console.log("bun.com   :", bun.map((a) => a.address).join(", "));

// 2. node:dns: other record types. MX = the mail servers of a domain.
const mail = await nodeDns.resolveMx("gmail.com");
console.log("MX gmail  :", mail.sort((a, b) => a.priority - b.priority)[0]?.exchange);

// 3. A name that does not exist rejects with an error: always catch it.
try {
  await dns.lookup("this-host-does-not-exist.invalid");
} catch (error) {
  console.log("Inconnu   :", (error as Error).message);
}

// 4. Bun keeps DNS answers in a cache for 30 seconds. prefetch() resolves a
//    name in advance, so the first fetch() to it does not wait for DNS.
dns.prefetch("example.com", 443);
await Bun.sleep(500);

const before = dns.getCacheStats();
await fetch("https://example.com").catch(() => {});
const after = dns.getCacheStats();

console.log("Cache DNS :", {
  entries: after.size,
  hitsDuringFetch: after.cacheHitsCompleted - before.cacheHitsCompleted,
});
