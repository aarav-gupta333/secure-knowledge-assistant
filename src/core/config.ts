import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

dotenv.config();

function findRoot(start: string): string {
  let dir = start;
  for (let i = 0; i < 8; i += 1) {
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
  auditLog: str("SKA_AUDIT_LOG", path.join(ROOT, "logs", "audit.jsonl")),

  // --- retrieval ---
  chunkLevel: str("SKA_CHUNK_LEVEL", "sub") as ChunkLevel,
  candidates: num("SKA_CANDIDATES", 250),
  topK: num("SKA_TOP_K", 5),
  relevanceFloor: num("SKA_RELEVANCE_FLOOR", 0.05),

  // --- backends ---
  embeddingModel: str("SKA_EMBEDDING_MODEL", "Xenova/bge-small-en-v1.5"),
  llmModel: str("SKA_LLM_MODEL", "claude-sonnet-5-5"),
  anthropicApiKey: str("ANTHROPIC_API_KEY", ""),

  // --- security ---
  constantTimeFloorMs: num("SKA_TIME_FLOOR_MS", 120),
  maxRewrites: num("SKA_MAX_REWRITES", 1),

  port: num("PORT", 8000),
} as const;
