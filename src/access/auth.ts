import { createHash } from "node:crypto";

import type { Identity, Team } from "../core/types.js";

export class AuthError extends Error {
  constructor() {
    super("unauthorized");
    this.name = "AuthError";
  }
}

// The assessment's demo keys. A real deployment would load these from a secret
// store or an identity provider; the shape stays the same either way.
// `active: false` is how a key is revoked - it exists, and is still refused.
const KEYS: Record<string, { team: Team; active: boolean }> = {
  hr_key: { team: "hr", active: true },
  finance_key: { team: "finance", active: true },
  general_key: { team: "general", active: true },
  revoked_key: { team: "general", active: false },
};

// A short digest, so the audit log can identify a caller without ever
// recording the key itself.
function keyId(apiKey: string): string {
  return "k_" + createHash("sha256").update(apiKey, "utf8").digest("hex").slice(0, 8);
}

// The only place a team is decided. It takes an API key and nothing else -
// no request field, no tool argument, no part of the question.
export function resolveIdentity(apiKey: string | undefined | null): Identity {
  if (typeof apiKey !== "string" || apiKey.length === 0) throw new AuthError();

  const record = KEYS[apiKey];
  // unknown key and revoked key must be indistinguishable
  if (!record || !record.active) throw new AuthError();

  return { keyId: keyId(apiKey), team: record.team };
}
