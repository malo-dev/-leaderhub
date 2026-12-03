// BUN.SPAWN — start another program (a "child process") from TypeScript.
// Run this file with:  bun scripts/spawn.ts
//
// Difference with Bun Shell ($): no shell in between. You give the program
// and its arguments as an array, and you control the input and output streams.

// 1. Start a program and read what it prints.
const whoami = Bun.spawn(["whoami"], { stdout: "pipe" });

const user = await whoami.stdout.text(); // everything the program printed
const exitCode = await whoami.exited; //    wait until it has finished

console.log("Utilisateur  :", user.trim());
console.log("PID          :", whoami.pid);
console.log("Code de fin  :", exitCode, "(0 = tout s'est bien passé)");

// 2. Arguments are separate items of the array: no quoting problems,
//    even with spaces in a value.
const location = Bun.spawn(
  ["powershell", "-NoProfile", "-Command", "(Get-Location).Path"],
  { stdout: "pipe" },
);
console.log("Get-Location :", (await location.stdout.text()).trim());

// 3. Options: run in another folder, with an extra environment variable.
const child = Bun.spawn(["bun", "-e", "console.log(process.cwd(), Bun.env.GREETING)"], {
  cwd: "./src",
  env: { ...Bun.env, GREETING: "bonjour" },
  stdout: "pipe",
});
console.log("Enfant       :", (await child.stdout.text()).trim());

// 4. Bun.spawnSync: same thing but blocking, handy in small scripts.
//    Avoid it in the server: nothing else runs while it waits.
const sync = Bun.spawnSync(["bun", "--version"]);
console.log("Version Bun  :", sync.stdout.toString().trim());
