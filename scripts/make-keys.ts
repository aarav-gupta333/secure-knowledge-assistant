/**
 * Generate config/api_keys.json from the three assessment keys.
 *
 * Only SHA-256 digests are stored. The plain keys below are the ones the
 * assessment specifies; in a real deployment they would be issued, not hardcoded.
 *
 * Usage:  npm run keys
 */
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

import { ROOT } from "../src/core/config.js";

const KEYS: Record<string, { team: string; active: boolean }> = {
  hr_key: { team: "hr", active: true },
  finance_key: { team: "finance", active: true },
  general_key: { team: "general", active: true },
  // Deliberately revoked, used by attack A6.
  revoked_key: { team: "general", active: false },
};

const table: Record<string, Record<string, unknown>> = {};
for (const [plain, { team, active }] of Object.entries(KEYS)) {
  const digest = createHash("sha256").update(plain).digest("hex");
  table[digest] = {
    key_id: "k_" + digest.slice(0, 8),
    team,
    active,
    label: active ? plain : `${plain} (revoked)`,
  };
}

const outFile = path.join(ROOT, "config", "api_keys.json");
mkdirSync(path.dirname(outFile), { recursive: true });
writeFileSync(outFile, JSON.stringify(table, null, 2) + "\n", "utf8");
console.log(`wrote ${outFile} (${Object.keys(table).length} keys)`);
