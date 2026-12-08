/**
 * Embedding backends.
 *
 * Default is a local transformers.js model, so the project runs with no
 * embedding API key. A dependency-free hashing embedder is the fallback, which
 * keeps the test suite fast and runnable with no model download.
 */
import { createHash } from "node:crypto";

import { settings } from "../core/config.js";

export interface Embedder {
  readonly name: string;
  readonly dim: number;
  encode(texts: string[]): Promise<number[][]>;
}

const TOKEN = /[a-z0-9]+/g;

/**
 * Deterministic bag-of-words hashing embedder. Not competitive with a trained
 * model, but it needs no downloads and keeps the pipeline runnable offline.
 */
export class HashingEmbedder implements Embedder {
  readonly name = "hashing";
  readonly dim: number;

  constructor(dim = 512) {
    this.dim = dim;
  }

  private vector(text: string): number[] {
    const vec = new Array<number>(this.dim).fill(0);
    for (const match of text.toLowerCase().matchAll(TOKEN)) {
      const token = match[0];
      for (const gram of [token, token.slice(0, 4)]) {
        const digest = createHash("md5").update(gram).digest("hex").slice(0, 8);
        vec[parseInt(digest, 16) % this.dim]! += 1;
      }
    }
    const norm = Math.sqrt(vec.reduce((sum, v) => sum + v * v, 0)) || 1;
    return vec.map((v) => v / norm);
  }

  async encode(texts: string[]): Promise<number[][]> {
    return texts.map((t) => this.vector(t));
  }
}

class TransformersEmbedder implements Embedder {
  readonly name = "transformers";
  dim = 384;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  constructor(private readonly pipe: any) {}

  async encode(texts: string[]): Promise<number[][]> {
    const out: number[][] = [];
    for (const text of texts) {
      const result = await this.pipe(text, { pooling: "mean", normalize: true });
      const values = Array.from(result.data as Float32Array, Number);
      this.dim = values.length;
      out.push(values);
    }
    return out;
  }
}

let cached: Embedder | null = null;

export async function getEmbedder(): Promise<Embedder> {
  if (cached) return cached;

  const choice = settings.embeddingBackend;
  if (choice === "auto" || choice === "transformers") {
    try {
      // Resolved at runtime only: the package is an optional dependency, so a
      // static import would break `tsc` and `npm ci --omit=optional`.
      const specifier = "@huggingface/transformers";
      const { pipeline } = (await import(specifier)) as {
        pipeline: (task: string, model: string) => Promise<unknown>;
      };
      const pipe = await pipeline("feature-extraction", settings.embeddingModel);
      cached = new TransformersEmbedder(pipe);
      return cached;
    } catch (error) {
      if (choice !== "auto") throw error;
      console.error(
        `[embeddings] transformers unavailable (${(error as Error).message}); ` +
          "falling back to hashing embedder",
      );
    }
  }
  cached = new HashingEmbedder();
  return cached;
}

export function resetEmbedder(): void {
  cached = null;
}
