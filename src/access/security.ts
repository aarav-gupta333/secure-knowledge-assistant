import { settings } from "../core/config.js";

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

// pads short lookups to a fixed floor so you can't detect a hidden document by timing
export async function constantTime<T>(fn: () => T | Promise<T>, floorMs?: number): Promise<T> {
  const limit = floorMs ?? settings.constantTimeFloorMs;
  const started = performance.now();
  try {
    return await fn();
  } finally {
    const remaining = limit - (performance.now() - started);
    if (remaining > 0) await sleep(remaining);
  }
}
