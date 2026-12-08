/**
 * Append-only JSONL audit log.
 *
 * Rule 3 of the brief: record time, team, tool, query and outcome.
 * Never a raw API key, never restricted document content, never document titles
 * the caller was not permitted to see.
 */
import { appendFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";

import { settings } from "../core/config.js";
import type { Identity } from "../core/types.js";

export const ANSWERED = "answered";
export const NOT_FOUND = "not_found";
export const REFUSED = "refused";
export const UNAUTHORIZED = "unauthorized";
export const ERROR = "error";

export interface AuditEntry {
  ts: string;
  requestId: string;
  keyId: string | null;
  team: string | null;
  tool: string;
  query: string;
  resultCount: number;
  outcome: string;
  latencyMs: number | null;
  [extra: string]: unknown;
}

export interface LogOptions {
  resultCount?: number;
  latencyMs?: number;
  requestId?: string;
  extra?: Record<string, unknown>;
}

/** Write one audit line and return it (handy in tests). */
export function log(
  identity: Identity | null,
  tool: string,
  query: string,
  outcome: string,
  options: LogOptions = {},
): AuditEntry {
  const entry: AuditEntry = {
    ts: new Date().toISOString(),
    requestId: options.requestId ?? randomUUID(),
    keyId: identity?.keyId ?? null, // hashed label, not the key
    team: identity?.team ?? null,
    tool,
    // The question is allowed by the brief; retrieved content is not.
    query: (query ?? "").slice(0, 300),
    resultCount: options.resultCount ?? 0,
    outcome,
    latencyMs: options.latencyMs === undefined ? null : Number(options.latencyMs.toFixed(2)),
    ...(options.extra ?? {}),
  };

  mkdirSync(path.dirname(settings.auditLog), { recursive: true });
  appendFileSync(settings.auditLog, JSON.stringify(entry) + "\n", "utf8");
  return entry;
}
