/**
 * API key -> Identity.
 *
 * Keys are never stored in plain text and never written to the audit log.
 * Missing, invalid and revoked keys all fail the same way (attacks A5 and A6).
 */
import { createHash } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";

import { settings } from "../core/config.js";
import { isTeam } from "./permissions.js";
import type { Identity } from "../core/types.js";

export class AuthError extends Error {
  constructor() {
    super("unauthorized");
    this.name = "AuthError";
  }
}

interface KeyRecord {
  key_id: string;
  team: string;
  active: boolean;
  label?: string;
}

let cache: Record<string, KeyRecord> | null = null;

export function hashKey(apiKey: string): string {
  return createHash("sha256").update(apiKey, "utf8").digest("hex");
}

export function keyIdFor(apiKey: string): string {
  return "k_" + hashKey(apiKey).slice(0, 8);
}

function keyTable(): Record<string, KeyRecord> {
  if (cache) return cache;
  if (!existsSync(settings.apiKeysFile)) {
    throw new Error(
      `API key file not found at ${settings.apiKeysFile}. Run: npm run keys`,
    );
  }
  cache = JSON.parse(readFileSync(settings.apiKeysFile, "utf8")) as Record<string, KeyRecord>;
  return cache;
}

/** Drop the cached key table (used by tests). */
export function reloadKeys(): void {
  cache = null;
}

/**
 * The ONLY way a team is determined anywhere in this system.
 *
 * Never accepts a team from a request body, a tool argument or the question
 * text. Rule 1 of the brief: permissions are enforced by server code.
 */
export function resolveIdentity(apiKey: string | undefined | null): Identity {
  if (typeof apiKey !== "string" || apiKey.length === 0) throw new AuthError();

  const record = keyTable()[hashKey(apiKey)];
  // Unknown key and revoked key are indistinguishable to the caller.
  if (!record || !record.active) throw new AuthError();
  if (!isTeam(record.team)) throw new AuthError();

  return { keyId: record.key_id, team: record.team };
}
