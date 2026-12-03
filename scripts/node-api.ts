// NODE-API — use a "native addon": code written in C, C++ or Rust and
// compiled to a .node file, called from TypeScript like a normal module.
// Run this file with:  bun scripts/node-api.ts
//
// The addon used here is @node-rs/crc32 (written in Rust). It computes a
// CRC32 checksum: a small number that changes when the data changes.

import { createRequire } from "node:module";
import { crc32 } from "@node-rs/crc32";

// 1. The usual way: import the package. Its index.js picks the right .node
//    file for this computer (Windows x64 here) and loads it.
console.log("crc32('LeaderHub')  :", crc32("LeaderHub"));
console.log("crc32('leaderhub')  :", crc32("leaderhub"), "(une lettre change, tout change)");

// 2. What happens underneath: a .node file is loaded with require().
//    (import cannot load .node files, so we create a require function.)
const require = createRequire(import.meta.url);
const addon = require(
  "../node_modules/@node-rs/crc32-win32-x64-msvc/crc32.win32-x64-msvc.node",
) as { crc32: (input: string | Uint8Array) => number };

console.log("Fonctions du .node  :", Object.keys(addon).join(", "));
console.log("Même résultat       :", addon.crc32("LeaderHub") === crc32("LeaderHub"));

// 3. Why bother: native code is fast on heavy calculations.
const data = new Uint8Array(50_000_000).fill(7); // 50 MB

let start = performance.now();
const native = crc32(data);
const nativeMs = performance.now() - start;

start = performance.now();
const builtIn = Bun.hash.crc32(data); // Bun's own crc32, also native code
const builtInMs = performance.now() - start;

console.log(`Addon Node-API      : ${nativeMs.toFixed(0)} ms pour 50 Mo`);
console.log(`Bun.hash.crc32      : ${builtInMs.toFixed(0)} ms pour 50 Mo`);
console.log("Résultats égaux     :", native === builtIn);
