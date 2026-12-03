// JOB HANDLERS — the actual work of each job type.
// The queue thread loads this file in a fresh Bun.ModuleGraph for every job
// (see queue.worker.ts), so nothing here is shared between two jobs.

export type Job = {
  id: string;
  type: string;
  payload: unknown;
  queuedAt: string;
};

export async function handle(job: Job) {
  switch (job.type) {
    // Heavy calculation: it keeps a CPU core busy for a few seconds.
    // On the main thread it would freeze every HTTP request meanwhile.
    case "report": {
      const asked = Number((job.payload as { max?: number } | null)?.max);
      const max = Math.min(asked > 0 ? asked : 5_000_000, 20_000_000);
      return { max, primes: countPrimes(max) };
    }

    // Any other type: pretend to wait for something slow (an email server...).
    default:
      await Bun.sleep(3000);
      return { handled: job.type };
  }
}

function countPrimes(max: number) {
  let count = 0;

  for (let n = 2; n <= max; n++) {
    let prime = true;

    for (let d = 2; d * d <= n; d++) {
      if (n % d === 0) {
        prime = false;
        break;
      }
    }

    if (prime) count++;
  }

  return count;
}
