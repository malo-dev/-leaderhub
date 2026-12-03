// CRON — run code on a schedule.
// Run this file with:  bun scripts/cron.ts   (it waits up to one minute)
//
// A cron expression has 5 fields:  minute  hour  day-of-month  month  weekday
//   "* * * * *"       every minute
//   "*/15 * * * *"    every 15 minutes
//   "30 9 * * MON-FRI" at 09:30 from Monday to Friday
//   "@daily"          every day at midnight

// 1. Bun.cron.parse: when is the next time an expression matches?
const examples = ["* * * * *", "*/15 * * * *", "30 9 * * MON-FRI", "@daily"];

for (const expression of examples) {
  const next = Bun.cron.parse(expression);
  console.log(expression.padEnd(18), "→", next?.toLocaleString("fr-FR"));
}

// 2. Bun.cron(schedule, handler): run a function on that schedule, inside
//    this process. The smallest step of cron is one minute.
console.log("\nEn attente de la prochaine minute...");

let runs = 0;

const job = Bun.cron("* * * * *", () => {
  runs++;
  console.log(`[cron] exécution n°${runs} à ${new Date().toLocaleTimeString("fr-FR")}`);

  // Without stop(), the job would run every minute until the process ends.
  job.stop();
  console.log("Tâche arrêtée, fin du script.");
});
