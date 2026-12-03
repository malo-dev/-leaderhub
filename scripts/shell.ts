// BUN SHELL — run shell commands from TypeScript with the $ function.
// Run this file with:  bun scripts/shell.ts

import { $ } from "bun";

// .text() runs the command and returns what it printed, as a string.
const user = await $`whoami`.text();
console.log("Utilisateur :", user.trim());

// pwd is built into Bun Shell and works the same on Windows, macOS and Linux.
const folder = await $`pwd`.text();
console.log("Dossier     :", folder.trim());

// Get-Location is a PowerShell command, not a program: Bun Shell cannot run
// it directly, so we ask PowerShell to run it.
const location = await $`powershell -NoProfile -Command "(Get-Location).Path"`
  .text();
console.log("Get-Location:", location.trim());
