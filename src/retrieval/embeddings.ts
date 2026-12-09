import { settings } from "../core/config.js";

export interface Embedder {
  readonly name: string;
  readonly dim: number;
  encode(texts: string[]): Promise<number[][]>;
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
  const { pipeline } = await import("@huggingface/transformers");
  const pipe = await pipeline("feature-extraction", settings.embeddingModel);
  cached = new TransformersEmbedder(pipe);
  return cached;
}
