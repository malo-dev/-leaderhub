import { seedIfEmpty } from "./database/seed";
import server from "./server";
import { startWorker } from "./workers";

// First start: create the demo accounts and projects.
if (await seedIfEmpty()) {
  console.log("Demo data created. Login: camille@atelier-nord.fr (password: SEED_PASSWORD in .env)");
}

// Redis — queue: handle the queued jobs in the background.
startWorker();

console.log(`LeaderHub API running at ${server.url}`);
