/** Runtime configuration, read from environment variables. */
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

dotenv.config();

/**
 * Walk up from this module until package.json is found.
 *
 * This has to work both when running from source via tsx (src/config.ts) and
 * from the compiled output (dist/src/config.js), which sit at different depths.
 */
function findRoot(start: string): string {
  let dir = start;
  for (let i = 0; i < 6; i += 1) {
    if (existsSync(path.join(dir, "package.json"))) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return path.resolve(start, "..");
}

export const ROOT = findRoot(path.dirname(fileURLToPath(import.meta.url)));

const str = (name: string, fallback: string): string => process.env[name] ?? fallback;
const num = (name: string, fallback: number): number => {
  const raw = process.env[name];
  const parsed = raw === undefined ? NaN : Number(raw);
  return Number.isFinite(parsed) ? parsed : fallback;
};

export type ChunkLevel = "sub" | "chapter";

export const settings = {
  // --- data ---
  documentsDir: str("SKA_DOCUMENTS_DIR", path.join(ROOT, "data", "documents")),
  indexDir: str("SKA_INDEX_DIR", path.join(ROOT, "data", "index")),
  collection: str("SKA_COLLECTION", "knowledge"),

  // --- auth / audit ---
  apiKeysFile: str("SKA_API_KEYS_FILE", path.join(ROOT, "config", "api_keys.json")),
  auditLog: str("SKA_AUDIT_LOG", path.join(ROOT, "logs", "audit.jsonl")),

  // --- retrieval ---
  chunkLevel: str("SKA_CHUNK_LEVEL", "sub") as ChunkLevel,
  // The reranker is the accurate stage, so give it plenty to work with. On a
  // 237-chunk corpus, 20 candidates costs ~20 percentage points of hit@5 and
  // 60 still costs ~6; reranking the whole corpus is cheap at this size.
  // Lower this once the corpus is large enough for the rerank cost to matter.
  candidates: num("SKA_CANDIDATES", 250),
  topK: num("SKA_TOP_K", 5),
  relevanceFloor: num("SKA_RELEVANCE_FLOOR", 0.05),

  // --- backends ---
  embeddingBackend: str("SKA_EMBEDDING_BACKEND", "auto"), // auto | transformers | hash
  embeddingModel: str("SKA_EMBEDDING_MODEL", "Xenova/bge-small-en-v1.5"),
  llmBackend: str("SKA_LLM_BACKEND", "auto"), // auto | anthropic | heuristic
  llmModel: str("SKA_LLM_MODEL", "claude-sonnet-4-5"),
  anthropicApiKey: str("ANTHROPIC_API_KEY", ""),

  // --- security ---
  /**
   * Minimum wall-clock milliseconds for section lookups, so a restricted
   * document and a missing document cannot be told apart by timing (attack A2).
   */
  constantTimeFloorMs: num("SKA_TIME_FLOOR_MS", 120),
  maxRewrites: num("SKA_MAX_REWRITES", 1),

  port: num("PORT", 8000),
} as const;
