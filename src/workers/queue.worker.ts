import { redis } from "../database/redis";
import type { Job } from "./jobs";

// QUEUE THREAD — this file runs in a Worker: a second JavaScript thread,
// started by startWorker() in ./index.ts. Heavy jobs run here, so the main
// thread stays free to answer HTTP requests.

// BRPOP blocks its connection while it waits, so it gets its own.
const waiting = await redis.duplicate();

while (true) {
  try {
    // Wait up to 5 seconds for a job, oldest first.
    const item = await waiting.brpop("queue:jobs", 5);
    if (!item) continue;

    const job = JSON.parse(item[1]) as Job;
    const startedAt = Date.now();
    postMessage(`start  ${job.type} ${job.id}`);

    const outcome = await runJob(job);

    await redis.lpush(
      "queue:done",
      JSON.stringify({
        ...job,
        ...outcome,
        durationMs: Date.now() - startedAt,
        finishedAt: new Date().toISOString(),
      }),
    );
    await redis.ltrim("queue:done", 0, 9);
    postMessage(`done   ${job.type} ${job.id} (${Date.now() - startedAt} ms)`);
  } catch (error) {
    postMessage(`Redis unavailable: ${(error as Error).message}`);
    await Bun.sleep(5000);
  }
}

// Each job runs in its own Bun.ModuleGraph (experimental): jobs.ts is loaded
// again with fresh module state, and dispose() closes whatever the job left
// open (timers, connections...). A job that fails does not stop the thread.
async function runJob(job: Job) {
  const graph = new Bun.ModuleGraph();

  try {
    const jobs = (await graph.import(
      "./src/workers/jobs.ts",
    )) as typeof import("./jobs");

    return { status: "done", result: await graph.run(() => jobs.handle(job)) };
  } catch (error) {
    return { status: "failed", error: (error as Error).message };
  } finally {
    graph.dispose();
  }
}
