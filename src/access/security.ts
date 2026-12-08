/**
 * Timing defence for attack A2.
 *
 * A restricted document and a missing document must be indistinguishable. They
 * already return identical payloads; this pads short responses to a fixed floor
 * so the lookup itself cannot be timed either.
 */
import { settings } from "../core/config.js";

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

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
