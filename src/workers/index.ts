// QUEUE WORKER — starts the queue in a separate thread (a Bun Worker).
// The thread's code is in ./queue.worker.ts; it handles the jobs that the
// API put in the Redis list "queue:jobs" (see enqueue in src/services/index.ts).

export function startWorker() {
  // The path is resolved from the project root, like `bun ./src/...`.
  const worker = new Worker("./src/workers/queue.worker.ts");

  // The thread reports its progress with postMessage().
  worker.onmessage = (event) => {
    console.log(`[worker] ${event.data}`);
  };

  worker.addEventListener("error", (event) => {
    console.error(`[worker] crashed: ${event.message}`);
  });

  return worker;
}
